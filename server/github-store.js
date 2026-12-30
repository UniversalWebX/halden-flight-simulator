// Keeps accounts in a private GitHub repository, one small file each. The token stays on this server and is never sent to players.
//   ACCOUNT_REPO   owner/name of the repository. It must be private; a public one is refused.
//   ACCOUNT_TOKEN  a fine-grained token for that one repository, with "Contents: read and write" and nothing else.
// GitHub limits how often one may write, so changes collect in memory and go out together as one commit. A new or deleted account is written before the player gets an answer.
const crypto = require('crypto');
module.exports = (repo, token, o = {}) => {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw new Error('ACCOUNT_REPO must look like owner/name'); if (!token) throw new Error('ACCOUNT_TOKEN is missing');
  const API = (o.api || 'https://api.github.com') + '/repos/' + repo, EVERY = o.every ?? 30000, GAP = o.gap ?? 2000, KEEP = 6e5, PATIENCE = o.patience ?? 120000, log = o.log || (m => console.log('accounts: ' + m));
  const mem = new Map(), dirty = new Map(), file = id => { const h = crypto.createHash('sha256').update(id).digest('hex'); return 'accounts/' + h.slice(0, 2) + '/' + h + '.json'; };
  let branch = '', timer = null, busy = null, last = 0, failing = 0, hold = 0, stamp = 0, mine = '';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function call(method, path, body, accept) {
    const r = await fetch(API + path, { method, headers: { authorization: 'Bearer ' + token, accept: accept || 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'flight-game/1.0', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
    if (r.ok) return r.status === 204 ? null : r.json();
    const t = await r.text().catch(() => ''), after = +r.headers.get('retry-after'), spent = r.headers.get('x-ratelimit-remaining') === '0', e = new Error('GitHub answered ' + r.status + (r.status === 401 ? ': the token is wrong or has expired' : r.status === 403 && !spent && !after ? ': the token may not do this' : '')); e.status = r.status;
    if (after || spent || r.status === 429 || /secondary rate/i.test(t)) hold = Date.now() + Math.min(36e5, Math.max(6e4, after ? after * 1000 : spent ? +r.headers.get('x-ratelimit-reset') * 1000 - Date.now() : 0)); throw e;
  }
  // the first call checks the repository, and gives an empty one its first commit
  let opening = null; const open = () => opening = opening || (async () => {
    const r = await call('GET', ''); if (!r.private) throw new Error('the repository is public, so nothing will be stored there'); const b = r.default_branch || 'main';
    try { await call('GET', '/git/ref/heads/' + b); } catch (e) { if (e.status !== 404 && e.status !== 409) throw e; await call('PUT', '/contents/README.md', { message: 'Start', branch: b, content: Buffer.from('Saved games. Written by the game server; please do not edit by hand.\n').toString('base64') }); } branch = b;
  })().catch(e => { opening = null; throw e; });
  const read = async (id, ref) => { try { return await call('GET', '/contents/' + file(id) + '?ref=' + ref, null, 'application/vnd.github.raw+json'); } catch (e) { if (e.status === 404) return null; throw e; } };

  async function commit() {
    if (Date.now() < hold) throw new Error('waiting, GitHub asked for a pause'); await open(); const job = [...dirty]; if (!job.length) return;
    for (let go = 0; ; go++) {
      const head = (await call('GET', '/git/ref/heads/' + branch)).object.sha, base = (await call('GET', '/git/commits/' + head)).tree.sha, put = [];
      for (const [id, d] of job) {
        const there = !d.seen || d.fresh || d.rec === null || head !== mine ? await read(id, head) : undefined;
        if (d.fresh && there) { d.taken = true; continue; } /* someone else got this name first */ if (d.rec === null ? !there : there && there.rev > d.rec.rev) { d.old = true; continue; }
        put.push({ path: file(id), mode: '100644', type: 'blob', ...(d.rec === null ? { sha: null } : { content: JSON.stringify(d.rec) }) });
      }
      if (put.length) {
        const tree = await call('POST', '/git/trees', { base_tree: base, tree: put }), c = await call('POST', '/git/commits', { message: 'Save ' + put.length + (put.length === 1 ? ' account' : ' accounts'), tree: tree.sha, parents: [head] });
        try { await call('PATCH', '/git/refs/heads/' + branch, { sha: c.sha, force: false }); mine = c.sha; } catch (e) { if ((e.status === 422 || e.status === 409) && go < 4) { await wait(200 + 400 * go); continue; } throw e; }
      }
      for (const [id, d] of job) { if (d.taken || d.old) mem.delete(id); if (dirty.get(id) === d) dirty.delete(id); else if (dirty.has(id)) { dirty.get(id).fresh = false; dirty.get(id).seen = true; } } return;
    }
  }
  function flush() {
    if (busy) return busy; clearTimeout(timer); timer = null;
    return busy = (async () => { const w = last + GAP - Date.now(); if (w > 0) await wait(w); try { await commit(); failing = 0; } catch (e) { failing = failing || Date.now(); log(e.message); throw e; } finally { last = Date.now(); busy = null; if (dirty.size) later(failing ? Math.max(EVERY, hold - Date.now()) : EVERY); } })();
  }
  const later = ms => { if (!timer) { timer = setTimeout(() => { timer = null; flush().catch(() => { }); }, ms); if (timer.unref) timer.unref(); } };
  const note = (id, rec, x = {}) => { const d = { rec: rec && JSON.parse(JSON.stringify(rec)), n: ++stamp, seen: mem.has(id), ...x }, p = dirty.get(id); if (p && p.fresh) d.fresh = true; dirty.set(id, d); return d; };
  // wait until this very change has been written; the commit under way may have started before it
  const sure = async (id, d) => { for (let i = 0; i < 3 && dirty.get(id) === d; i++) await flush(); if (dirty.get(id) === d) throw new Error('could not be written'); };
  return {
    async get(id) { const d = dirty.get(id); if (d) return d.rec && JSON.parse(JSON.stringify(d.rec)); const m = mem.get(id); if (m && Date.now() - m.at < KEEP) return JSON.parse(m.t); if (Date.now() < hold) throw new Error('waiting, GitHub asked for a pause'); await open(); const r = await read(id, branch); if (r) { if (mem.size > 3000) mem.delete(mem.keys().next().value); mem.set(id, { at: Date.now(), t: JSON.stringify(r) }); } return r; },
    async add(id, r) { const d = note(id, r, { fresh: true }); try { await sure(id, d); } catch (e) { if (dirty.get(id) === d) dirty.delete(id); throw e; } if (d.taken) return false; mem.set(id, { at: Date.now(), t: JSON.stringify(r) }); return true; },
    async put(id, r) { const seen = mem.has(id) || dirty.has(id); note(id, r, { seen }); mem.set(id, { at: Date.now(), t: JSON.stringify(r) }); later(EVERY); if (failing && Date.now() - failing > PATIENCE) throw new Error('saves are not reaching GitHub'); },
    async del(id) { const d = note(id, null); mem.delete(id); await sure(id, d); },
    // before the server stops
    async close() { for (let i = 0; i < 3 && dirty.size; i++) await flush().catch(() => { }); return dirty.size; }, open
  };
};
