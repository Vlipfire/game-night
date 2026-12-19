import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundedBoxDist(px, py, halfW, halfH, radius) {
  const qx = Math.abs(px) - halfW + radius;
  const qy = Math.abs(py) - halfH + radius;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - radius;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;

  // Die face tilted slightly for a playful tabletop feel
  const dieHalf = size * 0.27;
  const dieRadius = size * 0.065;
  const angle = -0.14;
  const cosA = Math.cos(-angle);
  const sinA = Math.sin(-angle);

  // Two-player pip positions (diagonal pair in amber & coral + center subtle ivory pips for a 5-face? No, 2-player = stylized 2-pip die + ring!)
  const pipOffset = size * 0.115;
  const pipR = size * 0.056;
  const pips = [
    { x: -pipOffset, y: -pipOffset, color: [245, 158, 11] }, // Amber (Player 1)
    { x: pipOffset, y: pipOffset, color: [251, 113, 133] }, // Coral (Player 2)
    { x: pipOffset, y: -pipOffset, color: [52, 211, 153] }, // Emerald (Co-op)
    { x: -pipOffset, y: pipOffset, color: [52, 211, 153] }, // Emerald (Co-op)
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Deep tabletop espresso background (#121016)
      let r = 18;
      let g = 16;
      let b = 22;

      // Subtle warm radial glow behind the die
      const glow = Math.max(0, 1 - dist / (size * 0.56));
      r = Math.round(r + glow * 26);
      g = Math.round(g + glow * 16);
      b = Math.round(b + glow * 8);

      // Outer rounded card border (#1C1924)
      const cardDist = roundedBoxDist(dx, dy, size * 0.43, size * 0.43, size * 0.12);
      if (cardDist <= 0) {
        r = 28;
        g = 25;
        b = 36;
      }

      // Warm gold accent ring
      if (cardDist <= 0 && cardDist > -size * 0.018) {
        r = 245;
        g = 158;
        b = 11;
      }

      // Rotated die shadow
      const sx = dx - size * 0.012;
      const sy = dy - size * 0.024;
      const rsx = sx * cosA - sy * sinA;
      const rsy = sx * sinA + sy * cosA;
      if (roundedBoxDist(rsx, rsy, dieHalf, dieHalf, dieRadius) <= size * 0.01) {
        r = 12;
        g = 10;
        b = 15;
      }

      // Rotated warm ivory die face (#FAF6F0)
      const rx = dx * cosA - dy * sinA;
      const ry = dx * sinA + dy * cosA;
      const dieDist = roundedBoxDist(rx, ry, dieHalf, dieHalf, dieRadius);
      if (dieDist <= 0) {
        const bevel = Math.min(1, Math.max(0, -dieDist / (size * 0.04)));
        r = Math.round(232 + bevel * 18);
        g = Math.round(224 + bevel * 22);
        b = Math.round(212 + bevel * 28);

        for (const p of pips) {
          const pdx = rx - p.x;
          const pdy = ry - p.y;
          const pd = Math.sqrt(pdx * pdx + pdy * pdy);
          if (pd <= pipR) {
            r = p.color[0];
            g = p.color[1];
            b = p.color[2];
          }
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = path.resolve('client/public/icons');
fs.mkdirSync(outDir, { recursive: true });

for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  const filePath = path.join(outDir, name);
  fs.writeFileSync(filePath, renderIcon(size));
  console.log(`Generated ${filePath} (${size}x${size})`);
}
