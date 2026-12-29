// The aircraft's two radios. COM 1 talks to controllers on each airport's own frequencies. COM 2 is for other pilots:
// one shared channel, plus a private channel for every player's plane. AI aircraft have none.
(function () {
  const Net = FS.Net, C = FS.Comms = {
    apt: null, act: null, sby: null, com2: 0, auto: true, log: [], hear: () => { }, note: () => { }, change: () => { }, called: 0, calledAt: 0
  };
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, fmt = f => f.toFixed(3).replace(/(\.\d\d)0$/, '$1'); C.fmt = fmt;
  const towered = a => !a.geo || a.kind === 'L' || !!(a.freq || {}).t, lists = new Map();
  // the frequencies in use at an airport. Published ones where they are known; the rest are made up but always the same
  C.channels = a => {
    if (!a) return []; let L = lists.get(a.id); if (L) return L; const F = a.freq || {}, h = hash(a.id), nm = a.geo ? (a.town || a.name) : a.name.split(' ')[0] === 'Port' ? 'Halden' : a.name.split(' ')[0], used = new Set(), pick = (v, lo, n, k) => { let f = v || lo + (h >>> k) % n * .1; while (used.has(f.toFixed(3))) f += .025; used.add(f.toFixed(3)); return +f.toFixed(3); };
    if (!towered(a)) { const f = pick(F.c, 122.7, 5, 3); L = [{ k: 'all', name: nm + (a.kind === 'M' ? ' Radio' : ' Unicom'), f }]; }
    else { L = [{ k: 'atis', name: 'ATIS', f: pick(F.i, 126.2, 14, 2) }, { k: 'ground', name: nm + ' Ground', f: pick(F.g, 121.6, 4, 6) }, { k: 'tower', name: nm + ' Tower', f: pick(F.t, 118.3, 14, 9) }, { k: 'approach', name: nm + (a.kind === 'L' ? ' Arrival' : ' Terminal'), f: pick(F.a, 124.6, 14, 14) }]; }
    lists.set(a.id, L); return L;
  };
  C.now = () => C.list().find(c => c.f === C.act) || null; C.list = () => C.channels(C.apt); const by = k => { const L = C.list(); return L.find(c => c.k === k) || L.find(c => c.k === 'all') || null; }; C.by = by;
  const onto = c => c && (C.act === c.f || c.k === 'all' && C.now() === c);
  // which controller deals with a request
  const DESK = { push: 'ground', taxi: 'ground', park: 'ground', ready: 'tower', takeoff: 'tower', touch: 'approach', land: 'approach', goaround: 'tower', cancel: 'approach', weather: 'atis' };
  C.desk = i => by(DESK[i] || (C.now() && C.now().k !== 'atis' ? C.now().k : 'tower'));
  C.tune = f => { if (!f || C.act === f) return; C.sby = C.act || C.sby; C.act = f; C.click && C.click(); C.change(); const c = C.now(); if (c && c.k === 'atis') C.atis && C.atis(); };
  C.swap = () => { const a = C.act; if (!C.sby) return; C.act = C.sby; C.sby = a; C.click && C.click(); C.change(); const c = C.now(); if (c && c.k === 'atis') C.atis && C.atis(); };
  C.stepStandby = d => { const L = C.list(); if (!L.length) return; let i = L.findIndex(c => c.f === C.sby); i = (i + d + L.length) % L.length; if (L[i].f === C.act && L.length > 1) i = (i + d + L.length) % L.length; C.sby = L[i].f; C.change(); };
  C.station = (a, onGround) => { if (a === C.apt) return; C.apt = a; if (!a) { C.change(); return; } const first = by(onGround ? 'ground' : 'approach'), next = by(onGround ? 'tower' : 'tower'); C.act = first.f; C.sby = next.f; C.change(); };
  // a call from the shared sky. Returns true when this radio is tuned to hear it
  C.receive = m => {
    const c = by(m.ch); if (!c) return true; if (onto(c)) return true; if (m.me) { return true; }
    if (m.mine && !m.me) { if (C.auto) { C.tune(c.f); return true; } C.note(`${c.name} is calling you on ${fmt(c.f)}`); return false; } return false;
  };
  // about to ask for something: make sure the right controller is listening
  C.prepare = i => { const c = C.desk(i); if (!c || onto(c)) return true; if (C.auto || c.k === 'atis') { if (c.k !== 'atis') C.tune(c.f); return true; } C.note(`That is for ${c.name}. Tune COM 1 to ${fmt(c.f)}.`); return false; };

  // --- COM 2: pilots
  const SHARED = 122.75, own = slot => +(123.1 + slot * .025).toFixed(3); C.shared = SHARED; C.mine = () => own(Net.slot || 0); C.of = p => own(p.s || 0);
  C.pilots = () => [{ id: 0, name: 'Pilots nearby', f: SHARED }, ...(Net.state === 'on' ? [{ id: Net.id, name: 'Your channel', f: C.mine() }, ...[...Net.players.values()].map(p => ({ id: p.id, name: p.n, f: C.of(p), v: !!p.v }))] : [])];
  C.com2F = () => { const p = C.pilots().find(x => x.id === C.com2); return p ? p.f : SHARED; }; C.com2Name = () => { const p = C.pilots().find(x => x.id === C.com2); return p ? p.name : 'Pilots nearby'; };
  C.tune2 = id => { if (!C.pilots().some(p => p.id === id)) id = 0; if (id === C.com2) return; C.com2 = id; if (Net.state === 'on') Net.tune(id); C.click && C.click(); C.change(); };
  C.step2 = d => { const L = C.pilots(), i = L.findIndex(p => p.id === C.com2); C.tune2(L[(i + d + L.length) % L.length].id); };
  C.left = id => { if (C.com2 === id) { C.com2 = 0; C.change(); } }; C.joined = () => { C.com2 = 0; C.change(); };
  // somebody is speaking: say so once if it is on my own channel and I am listening elsewhere
  C.voice = m => { if (m.k === Net.id && Net.id && C.com2 !== Net.id) { const now = performance.now(), p = Net.players.get(m.id); if (p && (C.called !== m.id || now - C.calledAt > 20000)) { C.called = m.id; C.note(`${p.n} is calling on your channel, ${fmt(C.mine())}. Tune COM 2 to it to answer.`); } C.calledAt = now; } };
})();
