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
  ihdr[8] = 8;
  ihdr[9] = 6;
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
  return Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2) + Math.min(Math.max(qx, qy), 0) - radius;
}

const HD_GLYPHS = [
  '#...#.####.',
  '#...#.#...#',
  '#...#.#...#',
  '#####.#...#',
  '#...#.#...#',
  '#...#.#...#',
  '#...#.####.',
];

function renderIcon(size, opts = { round: false, foregroundOnly: false }) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const scale = opts.foregroundOnly ? 0.68 : 0.92;

  const dieHalf = size * 0.27 * scale;
  const dieRadius = size * 0.065 * scale;
  const angle = -0.14;
  const cosA = Math.cos(-angle);
  const sinA = Math.sin(-angle);
  const pipOffset = size * 0.115 * scale;
  const pipR = size * 0.056 * scale;
  const pips = [
    { x: -pipOffset, y: -pipOffset, color: [245, 158, 11] },
    { x: pipOffset, y: pipOffset, color: [251, 113, 133] },
    { x: pipOffset, y: -pipOffset, color: [52, 211, 153] },
    { x: -pipOffset, y: pipOffset, color: [52, 211, 153] },
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      let r = 18;
      let g = 16;
      let b = 22;
      let a = opts.foregroundOnly ? 0 : 255;

      if (opts.round && dist > size * 0.495) {
        a = 0;
      }

      if (!opts.foregroundOnly) {
        const glow = Math.max(0, 1 - dist / (size * 0.56));
        r = Math.round(r + glow * 26);
        g = Math.round(g + glow * 16);
        b = Math.round(b + glow * 8);

        const cardDist = roundedBoxDist(dx, dy, size * 0.43, size * 0.43, size * 0.12);
        if (cardDist <= 0) {
          r = 28;
          g = 25;
          b = 36;
        }
        if (cardDist <= 0 && cardDist > -size * 0.018) {
          r = 245;
          g = 158;
          b = 11;
        }
      }

      const rx = dx * cosA - dy * sinA;
      const ry = dx * sinA + dy * cosA;
      const dieDist = roundedBoxDist(rx, ry, dieHalf, dieHalf, dieRadius);
      if (dieDist <= 0) {
        const bevel = Math.min(1, Math.max(0, -dieDist / (size * 0.04 * scale)));
        r = Math.round(232 + bevel * 18);
        g = Math.round(224 + bevel * 22);
        b = Math.round(212 + bevel * 28);
        a = 255;
        for (const p of pips) {
          const pd = Math.hypot(rx - p.x, ry - p.y);
          if (pd <= pipR) {
            r = p.color[0];
            g = p.color[1];
            b = p.color[2];
          }
        }
      }

      // HD badge across the lower edge of the die
      const by = dy - size * 0.27 * scale;
      if (roundedBoxDist(dx, by, size * 0.21 * scale, size * 0.12 * scale, size * 0.04 * scale) <= 0) {
        [r, g, b, a] = [245, 158, 11, 255];
        const px = size * 0.023 * scale;
        const col = Math.floor(dx / px + 5.5);
        const row = Math.floor(by / px + 3.5);
        if (HD_GLYPHS[row]?.[col] === '#') [r, g, b] = [20, 17, 26];
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }

  return encodePng(size, size, rgba);
}

const resRoot = path.resolve('android/app/src/main/res');
const densities = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192],
];

for (const [folder, sz] of densities) {
  const dir = path.join(resRoot, folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'ic_launcher.png'), renderIcon(sz));
  fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), renderIcon(sz, { round: true, foregroundOnly: false }));
  fs.writeFileSync(
    path.join(dir, 'ic_launcher_foreground.png'),
    renderIcon(Math.round(sz * 2.25), { round: false, foregroundOnly: true }),
  );
  console.log(`Generated Android icons for ${folder} (${sz}px)`);
}
