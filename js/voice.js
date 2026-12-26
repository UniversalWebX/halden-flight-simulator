// Voice chat. Opt-in: nothing is captured or heard until it is switched on. Audio is Opus, relayed by the server so pilots never see each other's address.
(function () {
  const { clamp } = FS, Net = FS.Net, RATE = 48000, FRAME = 960;
  const V = {
    on: false, talking: false, key: false, held: false, mode: 'ptt', crewOnly: false, vol: 1, level: 0, muted: new Set(), who: new Map(), err: '', change: () => { },
    supported: () => typeof AudioEncoder !== 'undefined' && typeof AudioDecoder !== 'undefined' && typeof AudioWorkletNode !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    async start() {
      if (V.on || V.busy) return V.on; V.err = ''; if (!V.supported()) { V.err = 'This browser cannot do voice chat. Use an up-to-date Chrome or Edge.'; V.change(); return false; } V.busy = true;
      try {
        V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); const c = V.ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); await c.resume();
        const url = URL.createObjectURL(new Blob([`registerProcessor('cap', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(${FRAME}); this.n = 0; } process(i) { const x = i[0][0]; if (x) for (let k = 0; k < x.length; k++) { this.b[this.n++] = x[k]; if (this.n === ${FRAME}) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } });`], { type: 'text/javascript' })); await c.audioWorklet.addModule(url); URL.revokeObjectURL(url);
        V.src = c.createMediaStreamSource(V.stream); V.node = new AudioWorkletNode(c, 'cap', { numberOfOutputs: 1 }); V.src.connect(V.node); const z = c.createGain(); z.gain.value = 0; V.node.connect(z); z.connect(c.destination); V.node.port.onmessage = e => V.frame(e.data); V.out = c.createGain(); V.out.gain.value = V.vol; V.out.connect(c.destination);
        V.enc = new AudioEncoder({ output: k => { const b = new Uint8Array(k.byteLength); k.copyTo(b); V.pack.push(btoa(String.fromCharCode(...b))); if (V.pack.length >= 3) V.flush(); }, error: () => { V.err = 'The microphone stopped working. Turn voice chat off and on again.'; V.stop(); } }); V.enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: 24000 }); V.pack = []; V.ts = 0; V.hang = 0;
        for (const t of V.stream.getTracks()) { t.enabled = false; t.onended = () => { V.err = 'The microphone was disconnected.'; V.stop(); }; } V.on = true; V.announce();
      } catch (e) { V.err = e && e.name === 'NotAllowedError' ? 'The browser blocked the microphone. Allow it from the icon in the address bar, then try again.' : e && e.name === 'NotFoundError' ? 'No microphone was found. Plug one in and try again.' : 'Voice chat could not start: ' + (e && e.message); V.clean(); }
      V.busy = false; V.change(); return V.on;
    },
    clean() { if (V.stream) V.stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); try { V.enc && V.enc.state !== 'closed' && V.enc.close(); } catch (e) { } for (const p of V.who.values()) p.close(); V.who.clear(); if (V.ctx) V.ctx.close(); V.stream = V.enc = V.ctx = V.node = V.src = V.out = null; V.level = 0; },
    stop() { if (V.talking) V.talk(false); V.on = false; V.announce(); V.clean(); V.change(); },
    announce() { if (Net.state === 'on') Net.tx({ t: 'y', on: V.on ? 1 : 0 }); },
    talk(on) { if (on === V.talking) return; V.talking = on; if (!on) V.flush(true); V.change(); },
    flush(end) { const a = V.pack || []; V.pack = []; if ((a.length || end) && Net.state === 'on') Net.tx({ t: 'v', c: V.crewOnly && Net.crew ? 1 : 0, a, e: end ? 1 : 0 }); },
    // every frame from the microphone; only encoded while transmitting
    frame(x) {
      if (!V.on) return; let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; const rms = Math.sqrt(s / x.length); V.level = Math.max(rms, V.level * .85); if (V.mode === 'open') { if (rms > .012) V.hang = 25; else V.hang--; V.talk(Net.state === 'on' && V.hang > 0); } if (!V.talking || V.enc.state !== 'configured' || V.enc.encodeQueueSize > 8) return;
      const d = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: FRAME, numberOfChannels: 1, timestamp: V.ts, data: x }); V.ts += 20000; V.enc.encode(d); d.close();
    },
    // called every game tick
    tick() { if (!V.on) return; const want = Net.state === 'on' && (V.mode === 'open' ? V.talking : V.key || V.held), live = Net.state === 'on' && (V.mode === 'open' || want); for (const t of V.stream.getAudioTracks()) if (t.enabled !== live) t.enabled = live; if (V.mode === 'ptt') V.talk(want); V.out.gain.setTargetAtTime(V.vol * 1.6, V.ctx.currentTime, .05); const now = performance.now(); for (const p of V.who.values()) if (p.live && now - p.last > 600) { p.live = false; V.change(); } },
    hearing: () => { for (const p of V.who.values()) if (p.live) return true; return false; }, speaks: id => !!(V.who.get(id) && V.who.get(id).live),
    speaker(id, crew) {
      let p = V.who.get(id); if (p) return p; const c = V.ctx, g = c.createGain(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = crew ? 80 : 320; lp.type = 'lowpass'; lp.frequency.value = crew ? 9000 : 3600; hp.connect(lp); lp.connect(g); g.connect(V.out); p = { next: 0, last: 0, live: false, got: 0, peak: 0, ts: 0 };
      p.dec = new AudioDecoder({ error: () => { V.who.delete(id); }, output: a => { const n = a.numberOfFrames, b = c.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); a.copyTo(x, { planeIndex: 0, format: 'f32-planar' }); a.close(); let m = 0; for (let i = 0; i < n; i += 8) m = Math.max(m, Math.abs(x[i])); p.peak = Math.max(m, p.peak * .9); p.got++; const t = c.currentTime; if (p.next < t + .01) p.next = t + .10; if (p.next > t + .6) return; const s = c.createBufferSource(); s.buffer = b; s.connect(hp); s.start(p.next); p.next += n / a.sampleRate; } });
      p.dec.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 }); p.close = () => { try { p.dec.close(); } catch (e) { } g.disconnect(); }; V.who.set(id, p); return p;
    },
    recv(m) { if (!V.on || V.muted.has(m.id) || !Array.isArray(m.a)) return; try { const p = V.speaker(m.id, m.c); p.last = performance.now(); if (m.e) { if (p.live) { p.live = false; V.change(); } } else if (!p.live) { p.live = true; V.change(); } if (p.dec.decodeQueueSize > 30) return; for (const s of m.a) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); p.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: p.ts, data: u })); p.ts += 20000; } } catch (e) { const p = V.who.get(m.id); if (p) { p.close(); V.who.delete(m.id); } } },
    forget(id) { const p = V.who.get(id); if (p) { p.close(); V.who.delete(id); } V.muted.delete(id); },
    mute(id) { V.muted.has(id) ? V.muted.delete(id) : V.muted.add(id); const p = V.who.get(id); if (p) p.live = false; V.change(); }
  };
  const typing = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !['range', 'checkbox', 'radio'].includes(e.target.type);
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !typing(e) && !e.ctrlKey && !e.metaKey) V.key = true; }); addEventListener('keyup', e => { if (e.code === 'KeyR') V.key = false; }); addEventListener('blur', () => { V.key = false; });
  FS.Voice = V;
})();
