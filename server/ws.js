// Minimal WebSocket server side (RFC 6455): small text messages only, no extensions, no dependencies.
const crypto = require('crypto');
class Socket {
  constructor(sock, max) { this.s = sock; this.max = max; this.buf = Buffer.alloc(0); this.open = true; this.closing = false; this.alive = true; this.onmessage = this.onclose = () => { }; sock.setNoDelay(true); sock.setTimeout(0); sock.on('data', d => this.data(d)); sock.on('close', () => this.end()); sock.on('error', () => this.end()); }
  gone() { if (this.left) return; this.left = true; this.onclose(); } // tell the room at once, even if a proxy keeps the connection open
  end() { if (!this.open) return; this.open = false; this.s.destroy(); this.gone(); }
  frame(op, data) { const n = data.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : null; if (!h) return null; return Buffer.concat([h, data]); }
  raw(f) { if (!this.open || !f) return; if (this.s.writableLength > 262144) return this.end(); this.s.write(f); } // drop clients that stop reading
  send(o) { this.raw(this.frame(1, Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)))); }
  ping() { this.raw(this.frame(9, Buffer.alloc(0))); }
  close(code, why = "") { if (!this.open || this.closing) return; const b = Buffer.alloc(2 + Buffer.byteLength(why)); b.writeUInt16BE(code); b.write(why, 2); this.raw(this.frame(8, b)); this.closing = true; this.gone(); this.s.end(); setTimeout(() => this.end(), 500).unref(); }
  data(d) {
    if (!this.open || this.closing) return; this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    while (this.open && !this.closing && this.buf.length >= 2) {
      const b = this.buf, fin = b[0] & 128, rsv = b[0] & 112, op = b[0] & 15, masked = b[1] & 128; let n = b[1] & 127, o = 2;
      if (!masked || rsv) return this.close(1002, 'protocol'); if (!fin || op === 0 || op === 2) return this.close(1003, 'unsupported');
      if (n === 127) return this.close(1009, 'too big'); if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; } if (n > this.max) return this.close(1009, 'too big');
      if (b.length < o + 4 + n) return; const k = b.subarray(o, o + 4), p = Buffer.allocUnsafe(n); for (let i = 0; i < n; i++) p[i] = b[o + 4 + i] ^ k[i & 3]; this.buf = b.subarray(o + 4 + n); this.alive = true;
      if (op === 1) this.onmessage(p.toString('utf8')); else if (op === 8) return this.close(1000); else if (op === 9) this.raw(this.frame(10, p)); else if (op !== 10) return this.close(1002, 'protocol');
    }
  }
}
exports.accept = (req, sock, max = 1024) => {
  const key = req.headers['sec-websocket-key']; if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13') { sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return null; }
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); return new Socket(sock, max);
};
