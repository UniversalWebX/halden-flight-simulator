// Phones and tablets: a stick, a throttle, pedals and buttons on the glass, and the layout that goes with them. Loaded after input.js and before main.js.
//   FS.Touch.on         the touch controls are in use
//   FS.Touch.words(t)   the same message without its keyboard keys
//   FS.Touch.init(h)    h: what main.js lends (act, keys, ac, state, setState, cabin, crew, ...)
(() => {
  'use strict';
  const FS = window.FS, I = FS.Input, { clamp } = FS, $ = id => document.getElementById(id), mq = window.matchMedia ? matchMedia('(hover:none) and (pointer:coarse)') : { matches: false };
  const T = FS.Touch = { on: false, small: () => Math.min(screen.width, screen.height) < 600, coarse: () => mq.matches };

  // --- messages were written for a keyboard
  const SAY = [
    [/Hold W for full throttle\. It lifts off by itself; then steer with the arrow keys/, 'Push the throttle all the way up. It lifts off by itself; then steer with the stick'],
    [/Press Tab for pushback, fuel and the radio, then hold E to start/, 'Tap Radio for pushback and fuel, then tap Start engine'], [/Hold E to start\. Press Tab for pushback and the radio/, 'Tap Start engine. Tap Radio for pushback'],
    [/Push the mixture forward and hold E/, 'Tap Start engine'], [/[Hh]old E to restart it/, 'Tap Start engine to restart it'], [/Press M for the map/, 'Tap Map to see where you are'], [/Press U\b/, 'Tap Gear'], [/Press T to (take|hand over) the controls/, 'Tap More, then Swap controls'],
    [/Press Space to continue/, 'Tap Resume to continue'], [/Press R to join in/, 'Hold Pilots to join in'], [/then press Tab and ask/, 'then tap Radio and ask'], [/look at it and press E\. F2 takes you back/, 'look at it and tap it. Pilot seat takes you back'], [/Press E to /, 'Tap to '], [/Hold R, or your push-to-talk button, to speak/, 'Hold Pilots to speak'], [/ or press E\b/, ''], [/Chrome or Edge, or type/, 'Chrome, or type'], [/radio panel \(Tab\)/, 'Radio panel'], [/type your request( instead)? \(Tab\)/, 'type your request$1 under Radio'], [/Type your request instead \(Tab\)/, 'Type your request under Radio'],
    [/Drag to move, scroll to zoom\. Click an airport/, 'Drag to move, pinch to zoom. Tap an airport'], [/Or hold ` \(the key above Tab\) and speak/, 'Or keep a finger on “Hold to talk to ATC” and speak'],
    [/you moved the yoke/, 'you moved the stick'], [/Use W A S D to change/, 'Use the stick to change'], [/W A S D to change/, 'Use the stick to change'], [/W A S D to walk/, 'Use the stick to walk'], [/E or click to use/, 'tap to use'], [/F2 (takes|to|for|sits)/, 'Pilot seat $1'],
    [/ \((?:Esc|Enter|Tab|Space|F\d+|`|hold R)\)/g, '']];
  T.words = t => { if (!T.on || typeof t !== 'string') return t; for (const [a, b] of SAY) t = t.replace(a, b); return t; };

  const el = (c, text, tag = 'button') => { const e = document.createElement(tag); if (tag === 'button') e.type = 'button'; if (c) e.className = c; if (text) e.textContent = text; return e; };
  let H = null, root = null, more = null, U = {}, moved = [], startT = 0, walking = false;
  const V = { x: 0, y: 0, stick: null, thr: null, rev: false, rud: 0, pedals: null, hold: {} };

  // A finger belongs to the control it first touched until it is lifted, so every control can be used at the same time
  const track = (e, down, move, up) => {
    let id = null; const end = ev => { if (ev.pointerId !== id) return; id = null; ev.stopPropagation(); up(); };
    e.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); if (id !== null) return; id = ev.pointerId; try { e.setPointerCapture(id); } catch (x) { } down(ev); });
    e.addEventListener('pointermove', ev => { ev.stopPropagation(); if (ev.pointerId === id) move(ev); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(k, end);
    e.addEventListener('contextmenu', ev => ev.preventDefault()); loose.push(() => { if (id !== null) { id = null; up(); } });
  }, loose = [];
  T.letGo = () => { loose.forEach(f => f()); V.hold = {}; };
  const tap = (text, fn, c = '') => { const b = el(c, text); b.addEventListener('click', () => { b.blur(); fn(); }); return b; };
  const hold = (text, set, c = '') => { const b = el(c + ' hold', text), s = on => { b.setAttribute('aria-pressed', on); set(on); }; s(false); track(b, () => s(true), () => { }, () => s(false)); b.addEventListener('keydown', e => { if (e.code === 'Enter' && !e.repeat) s(true); }); b.addEventListener('keyup', e => { if (e.code === 'Enter') s(false); }); b.addEventListener('blur', () => s(false)); return b; };
  const held = k => on => { V.hold[k] = on; };

  // the centre is gentle and the edge gives everything
  const shape = v => { const a = Math.abs(v); return a < .04 ? 0 : Math.sign(v) * Math.pow((a - .04) / .96, 1.45); };

  function build() {
    const A = H.act, K = H.keys; root = el('', '', 'div'); root.id = 'tc'; root.hidden = true;
    const top = el('t-top', '', 'div'); top.append(U.pause = tap('Pause', () => A.pause())); const right = el('t-btns', '', 'div'); right.append(U.view = tap('View', () => A.view()), U.map = tap('Map', () => H.setState('map')), U.radio = tap('Radio', () => FS.Radio.toggle()), U.more = tap('More', () => sheet(more.hidden))); U.more.setAttribute('aria-expanded', 'false'); top.append(right);
    const left = el('t-left', '', 'div'); U.thr = el('t-thr', '', 'div'); U.thr.setAttribute('role', 'slider'); U.thr.setAttribute('aria-label', 'Throttle'); U.thr.setAttribute('aria-valuemin', 0); U.thr.setAttribute('aria-valuemax', 100); U.fill = el('', '', 'i'); U.pct = el('', '', 'b'); U.thr.append(U.fill, U.pct);
    { let y0 = 0, t0 = 0; track(U.thr, e => { y0 = e.clientY; t0 = H.ac().ctl.thr; V.thr = t0; }, e => { const raw = t0 - (e.clientY - y0) / (U.thr.clientHeight * .86); V.thr = clamp(raw, 0, 1); if (V.thr < .02) V.thr = 0; if (V.thr > .98) V.thr = 1; V.rev = raw < -.10; /* pulling on past idle is reverse, as on the real levers */ if (raw > 1) { y0 = e.clientY; t0 = 1; } }, () => { V.thr = null; V.rev = false; }); }
    const g = el('t-grid', '', 'div'); g.append(U.fu = tap('Flaps up', () => A.flapsUp()), U.fd = tap('Flaps down', () => A.flapsDown()), U.gear = tap('Gear', () => A.gear()), U.brake = hold('Brake', held('brakes'))); left.append(U.thr, g);
    U.stick = el('t-stick', '', 'div'); U.stick.setAttribute('aria-label', 'Control stick'); U.stick.setAttribute('role', 'application'); U.knob = el('', '', 'i'); U.stick.append(U.knob);
    { const put = e => { const r = U.stick.getBoundingClientRect(), R = r.width * .38; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } V.stick = [x, y]; V.x = shape(x); V.y = shape(y) * (H.cfg.stickUp ? -1 : 1); U.knob.style.transform = `translate(${x * R}px,${y * R}px)`; }; track(U.stick, put, put, () => { V.stick = null; V.x = V.y = 0; U.knob.style.transform = ''; }); }
    U.rud = el('t-rud', '', 'div'); U.rud.setAttribute('aria-label', 'Rudder'); U.rud.setAttribute('role', 'application'); U.rk = el('', 'Rudder', 'i'); U.rud.append(U.rk);
    { const put = e => { const r = U.rud.getBoundingClientRect(), R = r.width / 2 - 41, x = clamp((e.clientX - r.left - r.width / 2) / R, -1, 1); V.rud = shape(x); U.rk.style.transform = `translateX(${x * R}px)`; }; track(U.rud, put, put, () => { V.rud = 0; U.rk.style.transform = ''; }); }
    U.start = tap('Start engine', () => { startT = startT > 0 ? 0 : 45; }, 't-start'); U.use = tap('Use', () => H.cabin() && H.cabin().use(), 't-start'); U.use.hidden = true;
    U.L = el('t-notes', '', 'div'); U.R = el('t-notes r', '', 'div');
    more = el('', '', 'section'); more.id = 't-more'; more.hidden = true; more.setAttribute('aria-label', 'More controls'); const head = el('', '', 'header'); head.append(el('', 'More controls', 'h2'), tap('Close', () => sheet(false)));
    U.ap = el('t-ap', '', 'div'); const G = el('t-more', '', 'div'), go = f => () => { sheet(false); f(); };
    U.voice = hold('Pilots', on => { const Vo = FS.Voice; Vo.key = on; Vo.tick(); if (on && !Vo.on && !Vo.busy && FS.Net.state === 'on') { Vo.say('Turning voice chat on. Allow the microphone if your browser asks.'); Vo.start(); } }); U.voice.id = 't-voice'; U.voice.title = 'Hold to talk to other pilots';
    G.append(U.sb = tap('Speed brakes', () => A.speedbrake()), U.pk = tap('Parking brake', () => A.parkBrake()), U.ll = tap('Landing light', () => A.landing()), hold('Trim nose up', held('trimUp')), hold('Trim nose down', held('trimDown')), tap('Panel light', () => K.KeyO()), tap('Zoom in cockpit', go(() => K.KeyV())), tap('Flight plan', go(() => K.F4())), U.walk = tap('Walk in the cabin', go(() => K.F2())), U.swap = tap('Swap controls', go(() => K.KeyT())), U.full = tap('Full screen', go(() => T.full(true))), tap('Start again', go(() => A.reset())));
    more.append(head, U.ap, G); root.append(top, U.L, U.R, left, U.rud, U.start, U.use, U.stick); document.body.append(root, more);
    const box = el('t-pause', '', 'div'); box.append(tap('Resume', () => H.setState('fly'), 'main'), tap('Start again', () => A.reset()), tap('Menu', () => H.setState('menu'))); $('paused').append(box);
    // phones put a page to sleep without warning: let go of everything and stop the clock
    document.addEventListener('visibilitychange', () => { if (!document.hidden) return awake(); T.letGo(); if (T.on && H.state() === 'fly') H.setState('pause'); }); addEventListener('blur', T.letGo);
  }
  const sheet = on => { more.hidden = !on; U.more.setAttribute('aria-expanded', on); };

  // --- the panels that float on a big screen stand in two columns on a small one, so none can cover another
  const shift = (e, to) => { if (!e || moved.some(m => m[0] === e)) return; const c = document.createComment(''); e.before(c); moved.push([e, c]); to.append(e); };
  function arrange() { const hud = $('hud'); shift(hud.querySelector('.ap'), U.ap); for (const i of ['mic', 'job', 'rlog']) shift($(i), U.L); for (const i of ['chip', 'crew', 'war', 'coms', 'atc-talk', 't-voice']) shift($(i), U.R); if (!U.voice.parentNode) U.R.append(U.voice); }
  function restore() { for (const [e, c] of moved.reverse()) c.replaceWith(e); moved = []; }
  const TEXT = [];
  function set(on) {
    if (on === T.on) return; T.on = on; document.body.classList.toggle('touch', on); T.letGo(); if (on) { if (!root) build(); arrange(); } else { restore(); sheet(false); root.hidden = true; startT = 0; }
    if (!TEXT.length) for (const e of document.querySelectorAll('#r-close,#ask-y,#atc-talk,#map .side>p:first-of-type,#radio .note')) TEXT.push([e, e.textContent]); for (const [e, t] of TEXT) e.textContent = T.words(t); if (walking) walk(false); H.changed();
  }
  T.apply = () => { const m = H.cfg.touch || 'auto'; set(m === 'on' || m === 'auto' && T.coarse()); };

  // --- full screen hides the address bar. An iPhone can only do it from the Home Screen
  T.full = async side => { const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen; if (document.fullscreenElement && side) { try { await document.exitFullscreen(); } catch (e) { } return; } if (!f) { if (side) H.toast(navigator.standalone ? 'This is already full screen' : 'For full screen, use Share, then Add to Home Screen', 5); return; } try { await f.call(d, { navigationUI: 'hide' }); if (side && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { } };
  let lock = null; const awake = async () => { if (!T.on || lock || document.hidden || !navigator.wakeLock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { } };
  T.began = () => { if (!T.on) return; sheet(false); if (T.small() && !window.HALDEN_APP) T.full(false); awake(); if (T.small() && innerHeight > innerWidth && !T.told) { T.told = true; setTimeout(() => H.toast('Turn your phone sideways for a wider view', 4), 9000); } };

  // --- read by input.js before anything uses the controls
  const keyOf = { KeyW: 0, KeyS: 0, KeyA: 0, KeyD: 0 }; const walk = on => { walking = on; for (const k in keyOf) I.keys[k] = false; };
  T.feed = dt => {
    if (!T.on) return; const cab = H.cabin(); if (cab) { walking = true; const [x, y] = V.stick || [0, 0]; I.keys.KeyW = y < -.35; I.keys.KeyS = y > .35; I.keys.KeyA = x < -.35; I.keys.KeyD = x > .35; I.v.throttle = null; return; } if (walking) walk(false);
    if (V.stick) { I.v.roll = clamp(I.v.roll + V.x, -1, 1); I.v.pitch = clamp(I.v.pitch + V.y, -1, 1); I.src.roll = I.src.pitch = 'touch'; } if (V.rud) I.v.rudder = clamp(I.v.rudder + V.rud, -1, 1); if (V.thr !== null) { I.v.throttle = V.thr; I.src.throttle = 'touch'; }
    for (const k in V.hold) if (V.hold[k]) I.held[k] = true; if (V.rev) I.held.reverse = true; if (startT > 0) { startT -= dt; if (H.ac().running) startT = 0; else if (H.state() === 'fly') I.held.starter = true; }
  };

  // --- every frame: what is shown
  const text = (e, t) => { if (e.textContent !== t) e.textContent = t; }, hide = (e, h) => { if (e.hidden !== h) e.hidden = h; }, lit = (e, on) => { if (e.classList.contains('on') !== on) e.classList.toggle('on', on); };
  T.tick = () => {
    if (!T.on) return; const st = H.state(), ac = H.ac(), fly = st === 'fly' && !H.busy(), cab = H.cabin(), c = ac.ctl; if (root.hidden === fly) { root.hidden = !fly; if (!fly) { T.letGo(); sheet(false); } } if (!fly) return; if ($('atc-talk') && $('atc-talk').parentNode !== U.R) { shift($('atc-talk'), U.R); $('atc-talk').textContent = 'Hold to talk to ATC'; U.R.append(U.voice); }
    if (root.classList.contains('cab') !== !!cab) root.classList.toggle('cab', !!cab); hide(U.use, !cab); const pct = Math.round(c.thr * 100), t = c.rev ? 'REV' : pct + '%'; if (U.pct.textContent !== t) { U.pct.textContent = t; U.fill.style.height = pct + '%'; U.thr.setAttribute('aria-valuenow', pct); } lit(U.thr, !!c.rev);
    hide(U.start, !!cab || ac.running || !!ac.crashed || H.mirror()); text(U.start, startT > 0 ? 'Starting… tap to stop' : 'Start engine'); hide(U.gear, !ac.P.retract); hide(U.sb, !ac.P.brakeCD); hide(U.fd, ac.P.flaps.length < 2); hide(U.fu, ac.P.flaps.length < 2); hide(U.swap, !FS.Net.crew); hide(U.full, !!window.HALDEN_APP); hide(U.voice, FS.Net.state !== 'on');
    lit(U.gear, ac.P.retract && !!c.gear); lit(U.sb, !!c.speedbrake); lit(U.pk, !!c.park); lit(U.ll, !!H.landing()); text(U.walk, cab ? 'Pilot seat' : 'Walk in the cabin');
  };

  T.init = h => {
    H = h; T.apply(); if (mq.addEventListener) mq.addEventListener('change', T.apply);
    // a laptop with a touch screen: whichever was used last decides
    addEventListener('pointerdown', e => { if ((H.cfg.touch || 'auto') !== 'auto' || T.coarse()) return; if (e.pointerType === 'touch') set(true); else if (e.pointerType === 'mouse' && e.target.id === 'view') set(false); }, true);
    const s = $('g-touch'); if (s) { s.value = H.cfg.touch || 'auto'; s.onchange = () => { H.cfg.touch = s.value; H.save(); T.apply(); }; } const u = $('g-stick'); if (u) { u.checked = !!H.cfg.stickUp; u.onchange = () => { H.cfg.stickUp = u.checked; H.save(); }; }
    // Safari zooms the page on a pinch whatever the page asks for
    for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, e => e.preventDefault(), { passive: false });
  };
})();
