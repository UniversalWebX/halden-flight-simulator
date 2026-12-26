// Reads Mapbox vector tiles (the format OpenFreeMap serves). Used by the game and by tools/build-canada.js.
var FS = globalThis.FS = globalThis.FS || {};
function mvtModule(FS) {
  const utf = new TextDecoder();
  // want: layer names to keep. Returns { layer: { extent, f: [{ type: 1 point | 2 line | 3 polygon, p: {tags}, g: [[x, y, x, y, ...], ...] }] } }
  function decode(b, want) {
    let i = 0; const out = {};
    const vi = () => { let r = 0, s = 1, c; do { c = b[i++]; r += (c & 127) * s; s *= 128; } while (c > 127); return r; };
    const skip = w => { if (w === 0) vi(); else if (w === 1) i += 8; else if (w === 2) { const n = vi(); i += n; } else if (w === 5) i += 4; else throw new Error('bad tile'); };
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const value = end => { let v = null; while (i < end) { const t = vi(), f = t >> 3; if (f === 1) { const n = vi(); v = utf.decode(b.subarray(i, i + n)); i += n; } else if (f === 2) { v = dv.getFloat32(i, true); i += 4; } else if (f === 3) { v = dv.getFloat64(i, true); i += 8; } else if (f === 4 || f === 5) v = vi(); else if (f === 6) { const z = vi(); v = z % 2 ? -(z + 1) / 2 : z / 2; } else if (f === 7) v = !!vi(); else skip(t & 7); } return v; };
    const geom = (a, e, type) => {
      const keep = i, g = []; i = a; let x = 0, y = 0, cur = null; const zz = () => { const v = vi(); return v % 2 ? -(v + 1) / 2 : v / 2; };
      while (i < e) { const c = vi(), cmd = c & 7, n = c >> 3; if (cmd === 7) { if (cur) cur.push(cur[0], cur[1]); continue; } for (let k = 0; k < n; k++) { x += zz(); y += zz(); if (cmd === 1) { if (type === 1) g.push([x, y]); else g.push(cur = [x, y]); } else cur.push(x, y); } }
      i = keep; return g;
    };
    while (i < b.length) {
      const t = vi(); if (t >> 3 !== 3) { skip(t & 7); continue; }
      const len = vi(), end = i + len; let name = '', extent = 4096; const feats = [], keys = [], vals = [];
      while (i < end) { const q = vi(), f = q >> 3; if (f === 1) { const n = vi(); name = utf.decode(b.subarray(i, i + n)); i += n; } else if (f === 2) { const n = vi(); feats.push(i, i + n); i += n; } else if (f === 3) { const n = vi(); keys.push(utf.decode(b.subarray(i, i + n))); i += n; } else if (f === 4) { const n = vi(); vals.push([i, i + n]); i += n; } else if (f === 5) extent = vi(); else skip(q & 7); }
      if (want && !want.includes(name)) { i = end; continue; }
      const V = vals.map(([p, q]) => { i = p; return value(q); }), L = out[name] = { extent, f: [] };
      for (let k = 0; k < feats.length; k += 2) {
        i = feats[k]; const fe = feats[k + 1]; let type = 0, gs = 0, ge = 0; const p = {};
        while (i < fe) { const q = vi(), f = q >> 3; if (f === 2) { const n = vi(), z = i + n; while (i < z) { const kk = vi(), vv = vi(); p[keys[kk]] = V[vv]; } } else if (f === 3) type = vi(); else if (f === 4) { const n = vi(); gs = i; ge = i + n; i = ge; } else skip(q & 7); }
        if (ge) L.f.push({ type, p, g: geom(gs, ge, type) });
      }
      i = end;
    }
    return out;
  }
  FS.MVT = { decode };
}
mvtModule(FS);
