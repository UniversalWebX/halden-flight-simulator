// Runs before the game in the Android app
window.HALDEN_APP = 'android';
(() => {
  // the phone's speech recognition, in the shape the game expects from a browser
  let now = null; const E = window.HaldenEars, fire = (n, e = {}) => now && now['on' + n] && now['on' + n](e);
  if (E && E.ready()) window.SpeechRecognition = class { start() { now = this; E.start(); } stop() { if (now === this) E.stop(); } abort() { if (now === this) E.abort(); } };
  window.haldenHeard = (what, x) => {
    if (what === 'start') { fire('start'); fire('audiostart'); } else if (what === 'error') fire('error', { error: x }); else if (what === 'end') { const r = now; now = null; if (r && r.onend) r.onend({}); }
    else { const R = x.map(t => ({ transcript: t, confidence: .8 })); R.isFinal = what === 'final'; fire('result', { resultIndex: 0, results: [R] }); }
  };
  // the Back button. true: the game used it
  window.haldenBack = () => {
    const S = window.FS && FS.sim, hit = id => { const b = document.querySelector(id); if (!b || !b.offsetParent && getComputedStyle(b).position !== 'fixed') return false; b.click(); return true; }; if (!S || S.state === 'load') return false;
    if (hit('#plan:not([hidden]) header button') || hit('#desk:not([hidden]) header button') || hit('#t-more:not([hidden]) header button') || hit('#radio:not([hidden]) #r-close')) return true;
    if (S.cine) { S.endCine(); return true; } if (S.state === 'map') { document.getElementById('m-close').click(); return true; } if (S.state === 'fly') { S.setState('pause'); return true; } if (S.state === 'pause') { S.setState('menu'); return true; } return false;
  };
})();
