import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createPbrSet(
  size: number,
  painter: (
    albedo: CanvasRenderingContext2D,
    bump: CanvasRenderingContext2D,
    rough: CanvasRenderingContext2D,
    rand: () => number,
  ) => void,
  seed: number,
  repeatX = 1,
  repeatY = 1,
): PbrTextureSet {
  const cAlbedo = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cAlbedo.width = cBump.width = cRough.width = size;
  cAlbedo.height = cBump.height = cRough.height = size;

  const ctxA = cAlbedo.getContext('2d')!;
  const ctxB = cBump.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#888888';
  ctxR.fillRect(0, 0, size, size);

  painter(ctxA, ctxB, ctxR, mulberry32(seed));

  const map = configureTex(cAlbedo, true, repeatX, repeatY);
  const bumpMap = configureTex(cBump, false, repeatX, repeatY);
  const roughnessMap = configureTex(cRough, false, repeatX, repeatY);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose() {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createWoodPbr(
  baseHex = '#3d261a',
  grainHex = '#1f120b',
  glossiness = 0.48,
  size = 512,
): PbrTextureSet {
  const seed = hashString(`wood:${baseHex}:${grainHex}`);
  const roughBase = Math.round(Math.max(40, Math.min(235, (1 - glossiness) * 235)));
  const roughByte = `rgb(${roughBase},${roughBase},${roughBase})`;

  return createPbrSet(
    size,
    (ctxA, ctxB, ctxR, rand) => {
      ctxA.fillStyle = baseHex;
      ctxA.fillRect(0, 0, size, size);
      ctxB.fillStyle = '#909090';
      ctxB.fillRect(0, 0, size, size);
      ctxR.fillStyle = roughByte;
      ctxR.fillRect(0, 0, size, size);

      const planks = 4;
      const plankH = size / planks;
      for (let p = 0; p < planks; p++) {
        const y = p * plankH;
        ctxA.fillStyle = p % 2 === 0 ? 'rgba(255,220,180,0.04)' : 'rgba(0,0,0,0.07)';
        ctxA.fillRect(0, y, size, plankH);

        // Subtle plank roughness shift
        const rShift = roughBase + (p % 2 === 0 ? -12 : 10);
        ctxR.fillStyle = `rgb(${rShift},${rShift},${rShift})`;
        ctxR.fillRect(0, y, size, plankH);

        // Deep plank seam groove
        ctxA.fillStyle = 'rgba(8,5,3,0.62)';
        ctxA.fillRect(0, y, size, 3);
        ctxA.fillStyle = 'rgba(255,225,190,0.08)';
        ctxA.fillRect(0, y + 3, size, 2);

        ctxB.fillStyle = '#141414';
        ctxB.fillRect(0, y, size, 4);
        ctxB.fillStyle = '#c8c8c8';
        ctxB.fillRect(0, y + 4, size, 2);

        ctxR.fillStyle = '#e8e8e8';
        ctxR.fillRect(0, y, size, 4);
      }

      // Flowing wood fibers
      for (let i = 0; i < 180; i++) {
        const alpha = 0.05 + rand() * 0.16;
        const lw = 0.8 + rand() * 2.4;
        const y0 = (i / 180) * size;
        const amp = 2.5 + rand() * 3.8;
        const freq = 0.018 + rand() * 0.016;
        const phase = rand() * Math.PI * 2;

        ctxA.strokeStyle = grainHex;
        ctxA.globalAlpha = alpha;
        ctxA.lineWidth = lw;
        ctxB.strokeStyle = rand() > 0.5 ? '#666666' : '#a8a8a8';
        ctxB.globalAlpha = alpha * 1.4;
        ctxB.lineWidth = lw * 0.9;
        ctxR.strokeStyle = rand() > 0.45 ? '#b4b4b4' : '#646464';
        ctxR.globalAlpha = alpha;
        ctxR.lineWidth = lw;

        ctxA.beginPath();
        ctxB.beginPath();
        ctxR.beginPath();
        for (let x = 0; x <= size; x += 24) {
          const yy = y0 + Math.sin(x * freq + phase) * amp + Math.cos(x * 0.065 + i) * 1.0;
          if (x === 0) {
            ctxA.moveTo(x, yy);
            ctxB.moveTo(x, yy);
            ctxR.moveTo(x, yy);
          } else {
            ctxA.lineTo(x, yy);
            ctxB.lineTo(x, yy);
            ctxR.lineTo(x, yy);
          }
        }
        ctxA.stroke();
        ctxB.stroke();
        ctxR.stroke();
      }

      // Subtle knots
      for (let k = 0; k < 5; k++) {
        const kx = 48 + rand() * (size - 96);
        const ky = 28 + rand() * (size - 56);
        const rx = 18 + rand() * 22;
        const ry = 6 + rand() * 8;
        for (let ring = 1; ring <= 4; ring++) {
          ctxA.strokeStyle = grainHex;
          ctxA.globalAlpha = 0.16 - ring * 0.025;
          ctxA.lineWidth = 1.5;
          ctxA.beginPath();
          ctxA.ellipse(kx, ky, (rx * ring) / 4, (ry * ring) / 4, 0, 0, Math.PI * 2);
          ctxA.stroke();

          ctxB.strokeStyle = '#383838';
          ctxB.globalAlpha = 0.25 - ring * 0.04;
          ctxB.lineWidth = 1.4;
          ctxB.beginPath();
          ctxB.ellipse(kx, ky, (rx * ring) / 4, (ry * ring) / 4, 0, 0, Math.PI * 2);
          ctxB.stroke();
        }
      }

      ctxA.globalAlpha = 1;
      ctxB.globalAlpha = 1;
      ctxR.globalAlpha = 1;
    },
    seed,
  );
}

export function createMarblePbr(
  baseHex = '#ede9e3',
  veinHex = '#6c727c',
  accentHex = '#b89f6d',
  size = 512,
): PbrTextureSet {
  const seed = hashString(`marble:${baseHex}:${veinHex}:${accentHex}`);
  return createPbrSet(
    size,
    (ctxA, ctxB, ctxR, rand) => {
      ctxA.fillStyle = baseHex;
      ctxA.fillRect(0, 0, size, size);
      ctxB.fillStyle = '#a0a0a0';
      ctxB.fillRect(0, 0, size, size);
      // Polished stone roughness
      ctxR.fillStyle = '#2e2e2e';
      ctxR.fillRect(0, 0, size, size);

      // Soft cloudy mineral patches
      for (let i = 0; i < 42; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const r = 40 + rand() * 110;
        const grad = ctxA.createRadialGradient(cx, cy, 4, cx, cy, r);
        grad.addColorStop(0, i % 3 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(120,125,135,0.08)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctxA.fillStyle = grad;
        ctxA.fillRect(0, 0, size, size);
      }

      // Organic branching veins
      for (let v = 0; v < 26; v++) {
        let x = rand() * size;
        let y = rand() * size;
        const isGold = v % 7 === 0;
        ctxA.strokeStyle = isGold ? accentHex : veinHex;
        ctxA.globalAlpha = isGold ? 0.28 + rand() * 0.22 : 0.14 + rand() * 0.28;
        ctxA.lineWidth = isGold ? 1.0 + rand() * 1.6 : 1.2 + rand() * 3.8;

        ctxB.strokeStyle = isGold ? '#b0b0b0' : '#585858';
        ctxB.globalAlpha = 0.24;
        ctxB.lineWidth = ctxA.lineWidth;

        ctxR.strokeStyle = isGold ? '#1c1c1c' : '#5c5c5c';
        ctxR.globalAlpha = 0.35;
        ctxR.lineWidth = ctxA.lineWidth * 1.2;

        ctxA.beginPath();
        ctxB.beginPath();
        ctxR.beginPath();
        ctxA.moveTo(x, y);
        ctxB.moveTo(x, y);
        ctxR.moveTo(x, y);
        const dir = rand() * Math.PI * 2;
        for (let s = 0; s < 22; s++) {
          x += Math.cos(dir + Math.sin(s * 0.48 + v) * 0.85) * 26;
          y += Math.sin(dir + Math.cos(s * 0.42 + v) * 0.85) * 26;
          ctxA.lineTo(x, y);
          ctxB.lineTo(x, y);
          ctxR.lineTo(x, y);
        }
        ctxA.stroke();
        ctxB.stroke();
        ctxR.stroke();
      }

      // Fine mineral speckle
      for (let i = 0; i < 650; i++) {
        const px = rand() * size;
        const py = rand() * size;
        ctxA.fillStyle = rand() > 0.5 ? '#ffffff' : veinHex;
        ctxA.globalAlpha = 0.06 + rand() * 0.08;
        ctxA.fillRect(px, py, 2, 2);
      }
      ctxA.globalAlpha = 1;
      ctxB.globalAlpha = 1;
      ctxR.globalAlpha = 1;
    },
    seed,
  );
}

export function createBrushedMetalPbr(
  baseHex = '#c8a258',
  streakHex = '#7c5d24',
  size = 512,
): PbrTextureSet {
  const seed = hashString(`metal:${baseHex}:${streakHex}`);
  return createPbrSet(
    size,
    (ctxA, ctxB, ctxR, rand) => {
      ctxA.fillStyle = baseHex;
      ctxA.fillRect(0, 0, size, size);
      ctxB.fillStyle = '#808080';
      ctxB.fillRect(0, 0, size, size);
      ctxR.fillStyle = '#4c4c4c';
      ctxR.fillRect(0, 0, size, size);

      for (let y = 0; y < size; y++) {
        const light = rand() > 0.5;
        ctxA.fillStyle = light ? 'rgba(255,255,255,0.08)' : streakHex;
        ctxA.globalAlpha = 0.05 + rand() * 0.14;
        ctxA.fillRect(0, y, size, 1);

        const bVal = 96 + Math.floor(rand() * 68);
        ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        ctxB.globalAlpha = 0.55;
        ctxB.fillRect(0, y, size, 1);

        const rVal = 48 + Math.floor(rand() * 58);
        ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        ctxR.globalAlpha = 0.6;
        ctxR.fillRect(0, y, size, 1);
      }
      ctxA.globalAlpha = 1;
      ctxB.globalAlpha = 1;
      ctxR.globalAlpha = 1;
    },
    seed,
  );
}

export function createFeltPbr(
  baseHex = '#124a34',
  weaveHex = '#0a2d1f',
  size = 512,
): PbrTextureSet {
  const seed = hashString(`felt:${baseHex}:${weaveHex}`);
  return createPbrSet(
    size,
    (ctxA, ctxB, ctxR, rand) => {
      ctxA.fillStyle = baseHex;
      ctxA.fillRect(0, 0, size, size);
      ctxB.fillStyle = '#808080';
      ctxB.fillRect(0, 0, size, size);
      ctxR.fillStyle = '#e0e0e0';
      ctxR.fillRect(0, 0, size, size);

      // Crosshatch weave
      const step = 4;
      for (let i = 0; i < size; i += step) {
        ctxA.fillStyle = weaveHex;
        ctxA.globalAlpha = 0.16;
        ctxA.fillRect(0, i, size, 1);
        ctxA.fillRect(i, 0, 1, size);

        ctxB.fillStyle = '#505050';
        ctxB.globalAlpha = 0.45;
        ctxB.fillRect(0, i, size, 1);
        ctxB.fillStyle = '#a8a8a8';
        ctxB.fillRect(i, 0, 1, size);
      }

      // Soft micro fuzz fibers
      for (let f = 0; f < 2200; f++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 2 + rand() * 5;
        const ang = rand() * Math.PI;
        ctxA.strokeStyle = rand() > 0.4 ? 'rgba(255,255,255,0.08)' : weaveHex;
        ctxA.globalAlpha = 0.18 + rand() * 0.22;
        ctxA.lineWidth = 0.9;
        ctxA.beginPath();
        ctxA.moveTo(x, y);
        ctxA.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctxA.stroke();
      }
      ctxA.globalAlpha = 1;
      ctxB.globalAlpha = 1;
      ctxR.globalAlpha = 1;
    },
    seed,
  );
}
