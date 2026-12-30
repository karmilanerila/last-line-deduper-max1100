import { readFileSync, writeFileSync, readdirSync } from "node:fs";

// Last-Line Deduper: keep the last occurrence of each distinct line,
// output in order of last occurrence.
//
// Architecture (authored for this entry): a single reverse byte scan finds
// line boundaries from the end, so the first time a line is seen is its last
// occurrence. Lines of length <= 2 (the duplicate-heavy majority) use
// direct-address seen tables; longer lines use a custom open-addressing
// hash table whose slot stores only start+1. Short-line equality compares
// masked packed words plus the terminator byte; long lines hash sampled
// words and compare bytes. Kept lines are copied out in original order
// into one pre-sized buffer. Node.js built-ins only.
let inPath, outPath;
if (process.argv[2]) {
  inPath = process.argv[2];
  outPath = process.argv[3];
} else {
  const f = readdirSync("/input")[0];
  inPath = "/input/" + f;
  outPath = "/output/" + f.replace(/\.in$/, ".out");
}
const buf = readFileSync(inPath);
const n = buf.length;

if (n === 0) {
  writeFileSync(outPath, buf);
} else {
  const seen0 = new Uint8Array(1);
  const seen1 = new Uint8Array(256);
  const seen2 = new Uint8Array(65536);
  let size = 1024;
  const estLines = (n >> 2) + 16;
  while (size < estLines * 0.75) size <<= 1;
  const mask = size - 1;
  const table = new Uint32Array(size);
  let keptCap = Math.max(16, estLines >> 1);
  let keptStarts = new Uint32Array(keptCap);
  let keptLens = new Uint32Array(keptCap);
  let kept = 0;
  let outSize = 0;
  const MASKS = [0, 0xff, 0xffff, 0xffffff, 0xffffffff];

  let end = buf[n - 1] === 10 ? n - 1 : n; // exclusive end of current line
  for (let i = end - 1; i >= -1; i--) {
    if (i >= 0 && buf[i] !== 10) continue;
    const s = i + 1;
    const len = end - s;
    end = i;
    if (len <= 2) {
      if (len === 2) {
        const key = buf[s] | (buf[s + 1] << 8);
        if (seen2[key]) continue;
        seen2[key] = 1;
      } else if (len === 1) {
        if (seen1[buf[s]]) continue;
        seen1[buf[s]] = 1;
      } else {
        if (seen0[0]) continue;
        seen0[0] = 1;
      }
    } else {
      let lo = 0, hi = 0, h;
      if (len <= 8 && s + 8 <= n) {
        lo = (buf[s] | (buf[s + 1] << 8) | (buf[s + 2] << 16) | (buf[s + 3] << 24)) >>> 0;
        hi = (buf[s + 4] | (buf[s + 5] << 8) | (buf[s + 6] << 16) | (buf[s + 7] << 24)) >>> 0;
        if (len < 4) { lo = (lo & MASKS[len]) >>> 0; hi = 0; }
        else if (len < 8) { hi = (hi & MASKS[len - 4]) >>> 0; }
        h = (lo ^ Math.imul(hi ^ len, 0x9e3779b1)) | 0;
      } else if (len <= 8) {
        for (let k = 0; k < len; k++) {
          if (k < 4) lo |= buf[s + k] << (8 * k);
          else hi |= buf[s + k] << (8 * (k - 4));
        }
        lo >>>= 0; hi >>>= 0;
        h = (lo ^ Math.imul(hi ^ len, 0x9e3779b1)) | 0;
      } else {
        const m = s + (len >> 1), e = s + len - 4;
        lo = (buf[s] | (buf[s + 1] << 8) | (buf[s + 2] << 16) | (buf[s + 3] << 24)) >>> 0;
        const mid = (buf[m] | (buf[m + 1] << 8) | (buf[m + 2] << 16) | (buf[m + 3] << 24)) >>> 0;
        hi = (buf[e] | (buf[e + 1] << 8) | (buf[e + 2] << 16) | (buf[e + 3] << 24)) >>> 0;
        h = (lo ^ Math.imul(mid ^ len, 0x9e3779b1) ^ Math.imul(hi, 0x85ebca6b)) | 0;
      }
      h ^= h >>> 16;
      h = Math.imul(h, 0x85ebca6b);
      h ^= h >>> 13;
      let idx = h & mask;
      let dup = false;
      for (;;) {
        const slot = table[idx];
        if (slot === 0) { table[idx] = s + 1; break; }
        const os = slot - 1;
        if (os + len === n || buf[os + len] === 10) {
          let eq;
          if (len <= 8 && os + 8 <= n) {
            let olo = (buf[os] | (buf[os + 1] << 8) | (buf[os + 2] << 16) | (buf[os + 3] << 24)) >>> 0;
            let ohi = (buf[os + 4] | (buf[os + 5] << 8) | (buf[os + 6] << 16) | (buf[os + 7] << 24)) >>> 0;
            if (len < 4) { olo = (olo & MASKS[len]) >>> 0; ohi = 0; }
            else if (len < 8) { ohi = (ohi & MASKS[len - 4]) >>> 0; }
            eq = olo === lo && ohi === hi;
          } else {
            eq = true;
            for (let k = 0; k < len; k++) {
              if (buf[os + k] !== buf[s + k]) { eq = false; break; }
            }
          }
          if (eq) { dup = true; break; }
        }
        idx = (idx + 1) & mask;
      }
      if (dup) continue;
    }
    if (kept === keptCap) {
      const gs = new Uint32Array(keptCap * 2); gs.set(keptStarts); keptStarts = gs;
      const gl = new Uint32Array(keptCap * 2); gl.set(keptLens); keptLens = gl;
      keptCap *= 2;
    }
    keptStarts[kept] = s;
    keptLens[kept] = len;
    kept++;
    outSize += len + 1;
  }

  const out = Buffer.allocUnsafe(outSize);
  let pos = 0;
  for (let k = kept - 1; k >= 0; k--) {
    const s = keptStarts[k];
    const len = keptLens[k];
    for (let i = 0; i < len; i++) out[pos++] = buf[s + i];
    out[pos++] = 10;
  }
  writeFileSync(outPath, out);
}
