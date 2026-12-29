import * as THREE from 'three';
import type { TtrEdition } from '@shared/games/ticketToRide';

const MAP_W = 2048;
const MAP_H = 1280;
const WORLD_W = 12.6;
const WORLD_D = 8.2;

function toPx(wx: number, wz: number): [number, number] {
  const u = ((wx + WORLD_W / 2) / WORLD_W) * MAP_W;
  const v = ((wz + WORLD_D / 2) / WORLD_D) * MAP_H;
  return [u, v];
}

function traceSmoothPoly(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, close = true) {
  if (pts.length < 2) return;
  const px = pts.map(([x, z]) => toPx(x, z));
  ctx.beginPath();
  ctx.moveTo(px[0][0], px[0][1]);
  for (let i = 1; i < px.length - 1; i++) {
    const xc = (px[i][0] + px[i + 1][0]) / 2;
    const yc = (px[i][1] + px[i + 1][1]) / 2;
    ctx.quadraticCurveTo(px[i][0], px[i][1], xc, yc);
  }
  const last = px[px.length - 1];
  ctx.lineTo(last[0], last[1]);
  if (close) ctx.closePath();
}

/** [world x, world z, radius in px, colour, forest] */
type Region = [number, number, number, string, boolean?];

const REGIONS: Record<TtrEdition, Region[]> = {
  usa: [
    [-4.9, -2.3, 300, '#3f7d46', true], // Pacific Northwest
    [-4.8, 0.2, 260, '#c9a13f'], // California
    [-3.2, 1.2, 420, '#c8743a'], // Desert Southwest
    [-2.4, -1.2, 360, '#8d6a4a'], // Rockies
    [-0.4, -0.6, 440, '#d2b04c'], // Great Plains
    [0.2, 2.3, 330, '#b98a3e'], // Texas
    [1.6, -2.2, 330, '#4f8f4a', true], // North woods
    [3.7, -0.3, 380, '#4a8a3f', true], // Appalachia
    [3.2, 2.4, 330, '#5f9e55'], // South East
    [5.1, -2.2, 250, '#46804a', true], // New England
  ],
  europe: [
    [-4.3, 2.1, 340, '#c9963d'], // Iberia
    [-2.4, 0.3, 320, '#6a9e4c'], // France
    [-4.3, -2.2, 260, '#3f8a4c', true], // Isles
    [0.4, -1.0, 360, '#4d8244', true], // Central forests
    [-0.3, 0.7, 250, '#8d7458'], // Alps
    [0.6, 2.3, 250, '#b3993f'], // Italy
    [2.7, 1.4, 320, '#b07c42'], // Balkans
    [4.6, -1.5, 440, '#73994a', true], // Eastern plain
    [1.3, -3.3, 300, '#3f7a55', true], // Scandinavia
    [5.3, 2.2, 260, '#c58a45'], // Anatolia
  ],
  nordic: [
    [-4.7, -2.0, 220, '#7d8fa3'], // Iceland
    [-1.8, -0.7, 420, '#5d7890'], // Fjell
    [0.6, 0.6, 340, '#3f7060', true],
    [3.8, -0.6, 440, '#3d6b57', true], // Finnish forest
    [0.4, -2.8, 320, '#8ea6bd'], // Arctic
    [-0.5, 3.1, 220, '#6f9a5a'],
    [4.1, 3.1, 260, '#5f8a63', true],
  ],
};

/** Regional colour and forests, clipped to the coastline, so the land reads as a map. */
function paintTerrain(
  ctx: CanvasRenderingContext2D,
  polys: Array<Array<[number, number]>>,
  regions: Region[],
  night: boolean,
) {
  ctx.save();
  ctx.beginPath();
  for (const poly of polys) {
    const px = poly.map(([x, z]) => toPx(x, z));
    px.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
  ctx.clip();

  for (const [wx, wz, radius, color] of regions) {
    const [x, y] = toPx(wx, wz);
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `${color}d0`);
    g.addColorStop(0.55, `${color}80`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (const [wx, wz, radius, , forest] of regions) {
    if (!forest) continue;
    const [x, y] = toPx(wx, wz);
    ctx.fillStyle = 'rgba(28, 66, 40, 0.5)';
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * radius * 0.65;
      const tx = x + Math.cos(a) * d;
      const ty = y + Math.sin(a) * d;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 11);
      ctx.lineTo(tx + 7, ty + 6);
      ctx.lineTo(tx - 7, ty + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (night) {
    ctx.fillStyle = 'rgba(20, 28, 62, 0.4)';
    ctx.fillRect(0, 0, MAP_W, MAP_H);
  }
  ctx.restore();
}

function drawLandmass(
  ctx: CanvasRenderingContext2D,
  polys: Array<Array<[number, number]>>,
  landFill: string | CanvasGradient,
  shallowColor: string,
  coastInk: string,
  regions: Region[] = [],
  night = false,
) {
  // Shallow coastal shelf glow (3 concentric soft passes)
  for (const [lw, alpha] of [
    [68, 0.22],
    [38, 0.36],
    [18, 0.55],
  ] as const) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = shallowColor;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const poly of polys) {
      traceSmoothPoly(ctx, poly, true);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Land drop shadow for physical tabletop relief
  ctx.save();
  ctx.shadowColor = 'rgba(10, 22, 34, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = landFill;
  for (const poly of polys) {
    traceSmoothPoly(ctx, poly, true);
    ctx.fill();
  }
  ctx.restore();

  paintTerrain(ctx, polys, regions, night);

  // Crisp vintage sepia coastline ink
  ctx.save();
  ctx.strokeStyle = coastInk;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  for (const poly of polys) {
    traceSmoothPoly(ctx, poly, true);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRiver(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, color: string, width = 7) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceSmoothPoly(ctx, pts, false);
  ctx.stroke();
  ctx.restore();
}

function drawMountainGlyphs(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  ink = 'rgba(72, 56, 40, 0.42)',
  snow = 'rgba(255, 250, 240, 0.55)',
  scale = 1,
) {
  ctx.save();
  for (const [wx, wz] of pts) {
    const [x, y] = toPx(wx, wz);
    const w = 26 * scale;
    const h = 24 * scale;
    // Shadow side
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(x - w, y + h * 0.45);
    ctx.lineTo(x, y - h);
    ctx.lineTo(x + w, y + h * 0.45);
    ctx.closePath();
    ctx.fill();
    // Sunlit peak face
    ctx.fillStyle = snow;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w * 0.52, y + h * 0.08);
    ctx.lineTo(x, y - h * 0.16);
    ctx.lineTo(x - w * 0.42, y + h * 0.06);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawParchmentGrain(ctx: CanvasRenderingContext2D, strength = 0.035) {
  ctx.save();
  for (let i = 0; i < 1600; i++) {
    const x = (i * 977 + (i % 7) * 53) % MAP_W;
    const y = (i * 613 + (i % 11) * 41) % MAP_H;
    const r = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? `rgba(70, 50, 30, ${strength})` : `rgba(255, 248, 232, ${strength})`;
    ctx.fillRect(x, y, r * 2, r);
  }
  ctx.restore();
}

function drawCompassRose(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle nautical rhumb lines radiating out
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.1)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * (r + 12), Math.sin(ang) * (r + 12));
    ctx.lineTo(Math.cos(ang) * 1600, Math.sin(ang) * 1600);
    ctx.stroke();
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point star
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = i === 0 ? '#b91c1c' : color;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.22, 0);
    ctx.lineTo(0, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(245, 232, 200, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(-r * 0.22, 0);
    ctx.lineTo(0, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.14, 0);
    ctx.lineTo(-r * 0.14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#faf6f0';
  ctx.font = '900 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r * 1.4);
  ctx.restore();
}

function drawOceanWaves(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const x = (i * 251 + 47) % (MAP_W - 140) + 70;
    const y = (i * 197 + 63) % (MAP_H - 120) + 60;
    ctx.beginPath();
    ctx.arc(x, y, 22, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 28, y, 22, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCartouche(ctx: CanvasRenderingContext2D, title: string, subtitle: string, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const w = 440;
  const h = 76;
  ctx.fillStyle = 'rgba(20, 17, 14, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#d4a351';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 9);
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, -10);

  ctx.fillStyle = '#d6c39c';
  ctx.font = '700 14px sans-serif';
  ctx.fillText(subtitle, 0, 18);
  ctx.restore();
}

export const MAP_SIZE = { w: WORLD_W, d: WORLD_D };

/** Wooded areas as [x, z, radius, dense]. */
export const FORESTS = Object.fromEntries(
  Object.entries(REGIONS).map(([ed, list]) => [
    ed,
    list.map(([x, z, r, , dense]) => [x, z, (r / MAP_W) * WORLD_W * 0.72, Boolean(dense)] as [number, number, number, boolean]),
  ]),
) as Record<TtrEdition, Array<[number, number, number, boolean]>>;

/** Land coverage sampled from the same coastline as the artwork. */
export interface LandMask {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  /** Glossy sea, matte land. */
  roughness: THREE.CanvasTexture;
}

function createLandMask(polys: Array<Array<[number, number]>>): LandMask {
  const k = 0.25;
  const c = document.createElement('canvas');
  c.width = MAP_W * k;
  c.height = MAP_H * k;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#6a6a6a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.scale(k, k);
  ctx.fillStyle = '#f2f2f2';
  for (const p of polys) {
    traceSmoothPoly(ctx, p, true);
    ctx.fill();
  }
  // Soft edge, so the coast slopes instead of stepping
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.2;
  for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1]]) ctx.drawImage(c, x, y);
  return { data: ctx.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, roughness: new THREE.CanvasTexture(c) };
}

/** 0 at sea, 1 on land. */
export function sampleLand(mask: LandMask, x: number, z: number): number {
  const u = Math.max(0, Math.min(mask.w - 1, Math.floor((x / WORLD_W + 0.5) * mask.w)));
  const v = Math.max(0, Math.min(mask.h - 1, Math.floor((z / WORLD_D + 0.5) * mask.h)));
  return Math.max(0, Math.min(1, (mask.data[(v * mask.w + u) * 4] - 106) / 136));
}

export function createCartographicMapTexture(edition: TtrEdition, night = false): { texture: THREE.CanvasTexture; mask: LandMask } {
  let land: Array<Array<[number, number]>> = [];
  const c = document.createElement('canvas');
  c.width = MAP_W;
  c.height = MAP_H;
  const ctx = c.getContext('2d')!;

  // Bathymetric ocean base
  const seaGrad = ctx.createRadialGradient(MAP_W / 2, MAP_H / 2, 120, MAP_W / 2, MAP_H / 2, MAP_W * 0.65);
  if (edition === 'nordic') {
    seaGrad.addColorStop(0, '#164d73');
    seaGrad.addColorStop(0.65, '#0c3352');
    seaGrad.addColorStop(1, '#071f36');
  } else if (edition === 'europe') {
    seaGrad.addColorStop(0, '#1e5e87');
    seaGrad.addColorStop(0.65, '#134263');
    seaGrad.addColorStop(1, '#0b2940');
  } else {
    seaGrad.addColorStop(0, '#23648c');
    seaGrad.addColorStop(0.68, '#154363');
    seaGrad.addColorStop(1, '#0c2940');
  }
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  if (night) {
    ctx.fillStyle = 'rgba(4, 8, 24, 0.55)';
    ctx.fillRect(0, 0, MAP_W, MAP_H);
  }
  drawOceanWaves(ctx);

  // Subtle latitude/longitude gridlines over water
  ctx.strokeStyle = 'rgba(255, 248, 225, 0.08)';
  ctx.lineWidth = 2;
  for (let gx = 128; gx < MAP_W; gx += 128) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, MAP_H);
    ctx.stroke();
  }
  for (let gy = 128; gy < MAP_H; gy += 128) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(MAP_W, gy);
    ctx.stroke();
  }

  if (edition === 'usa') {
    const landGrad = ctx.createLinearGradient(0, 0, MAP_W, MAP_H);
    landGrad.addColorStop(0, '#d8c7a0');
    landGrad.addColorStop(0.5, '#e8d7b2');
    landGrad.addColorStop(1, '#cfb98e');

    // Recognizable contiguous USA + adjacent Canada/Mexico hint
    const usaPoly: Array<[number, number]> = [
      [-5.6, -2.95], [-4.1, -3.15], [-2.1, -3.2], [0.4, -3.15], [1.9, -2.85],
      [2.8, -2.25], [3.6, -2.4], [4.7, -2.65], [5.85, -3.2], [6.1, -2.35],
      [5.55, -1.6], [5.25, -0.75], [4.95, 0.15], [4.55, 0.95], [4.05, 1.85],
      [4.55, 2.75], [4.85, 3.6], [4.35, 3.8], [3.85, 3.05], [3.3, 2.55],
      [2.65, 2.95], [2.2, 3.35], [1.35, 3.3], [0.6, 3.55], [-0.45, 3.7],
      [-1.0, 3.05], [-1.7, 3.1], [-2.95, 2.7], [-4.1, 2.45], [-4.75, 1.75],
      [-5.45, 0.8], [-5.6, -0.5], [-5.55, -1.8],
    ];
    land = [usaPoly];
    drawLandmass(ctx, land, landGrad, '#4ea3c7', '#5a432b', REGIONS.usa, night);

    // Great Lakes cutouts
    ctx.save();
    ctx.fillStyle = '#1f5e84';
    ctx.strokeStyle = '#5a432b';
    ctx.lineWidth = 3;
    const lakes: Array<Array<[number, number]>> = [
      [[0.75, -2.65], [1.65, -2.72], [1.75, -2.45], [0.9, -2.35]], // Superior
      [[1.72, -2.15], [2.05, -2.1], [2.08, -1.25], [1.78, -1.25]], // Michigan
      [[2.12, -2.28], [2.75, -2.15], [2.65, -1.72], [2.22, -1.8]], // Huron
      [[2.78, -1.45], [3.45, -1.55], [3.32, -1.25], [2.72, -1.2]], // Erie
    ];
    for (const lake of lakes) {
      traceSmoothPoly(ctx, lake, true);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Subtle vintage regional dashed borders
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 68, 42, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 10]);
    for (const line of [
      [[-3.6, -3.1], [-3.5, 2.4]],
      [[-1.9, -3.1], [-1.9, 2.8]],
      [[0.2, -3.1], [0.3, 3.2]],
      [[2.4, -1.6], [2.5, 2.9]],
      [[-5.4, -1.1], [4.9, -1.1]],
      [[-4.9, 1.0], [4.3, 1.0]],
    ] as Array<Array<[number, number]>>) {
      traceSmoothPoly(ctx, line, false);
      ctx.stroke();
    }
    ctx.restore();

    // Mississippi & Missouri rivers
    drawRiver(ctx, [[-2.0, -1.7], [-0.5, -1.2], [0.4, -0.1], [1.5, 0.6], [1.8, 1.8], [2.1, 3.1]], '#327ca8', 9);
    drawRiver(ctx, [[0.8, -2.1], [1.2, -0.8], [1.55, 0.4]], '#327ca8', 7);

    // Rocky Mountains & Appalachians illustrated ridges
    drawMountainGlyphs(ctx, [
      [-3.1, -2.5], [-2.8, -1.6], [-2.3, -1.0], [-1.9, -0.3], [-1.6, 0.6], [-1.7, 1.4],
      [-2.1, 1.8], [-3.4, -1.9], [-3.2, -0.9], [-2.8, 0.6],
    ], 'rgba(84, 62, 42, 0.42)', 'rgba(255, 250, 240, 0.58)', 1.15);
    drawMountainGlyphs(ctx, [
      [3.3, 0.8], [3.65, 0.35], [4.0, -0.3], [4.25, -0.95], [4.65, -1.65],
    ], 'rgba(72, 92, 62, 0.35)', 'rgba(232, 240, 220, 0.42)', 0.9);

    drawParchmentGrain(ctx, 0.032);
    drawCompassRose(ctx, 145, MAP_H - 135, 50, '#d4a351');
    drawCartouche(ctx, 'UNITED STATES RAILWAY', 'CLASSIC TRANSCONTINENTAL EDITION', 410, MAP_H - 94, 0.92);
  } else if (edition === 'europe') {
    const landGrad = ctx.createLinearGradient(0, 0, MAP_W, MAP_H);
    landGrad.addColorStop(0, '#c8d7b5');
    landGrad.addColorStop(0.55, '#d9d3b0');
    landGrad.addColorStop(1, '#bcc7a0');

    // Great Britain & Ireland (clearly separated by English Channel & North Sea!)
    const ukPoly: Array<[number, number]> = [
      [-4.65, -3.35], [-3.95, -3.35], [-3.65, -2.55], [-3.25, -1.55],
      [-3.4, -1.05], [-4.55, -0.95], [-4.7, -1.85], [-4.5, -2.65],
    ];
    const irelandPoly: Array<[number, number]> = [
      [-5.55, -2.25], [-4.95, -2.35], [-4.92, -1.45], [-5.58, -1.35],
    ];
    // Continental Europe (Iberia, France, Central Europe, Italy Boot, Balkans, East)
    const continentPoly: Array<[number, number]> = [
      [-5.1, 1.35], [-4.4, 1.2], [-3.35, 1.0], [-3.05, 0.1], [-3.1, -0.65],
      [-2.1, -1.2], [-1.35, -1.85], [-0.45, -1.95], [0.5, -2.0], [1.4, -2.25],
      [2.6, -2.45], [3.65, -2.95], [5.85, -3.2], [6.0, 2.75], [4.55, 2.6],
      [3.95, 2.05], [3.65, 2.9], [3.05, 3.25], [2.45, 2.65], [1.65, 1.75],
      [0.95, 1.45], [0.45, 1.25], [0.85, 2.55], [0.5, 3.05], [0.05, 2.65],
      [-0.45, 1.55], [-1.15, 1.35], [-1.85, 1.95], [-2.55, 2.7], [-3.65, 3.0],
      [-4.95, 2.85], [-5.25, 2.1],
    ];
    // Anatolia / Istanbul Asian side
    const anatoliaPoly: Array<[number, number]> = [
      [4.55, 1.3], [6.05, 1.2], [6.05, 3.05], [4.3, 2.95],
    ];
    // Scandinavia (Copenhagen / Stockholm across the Baltic Sea!)
    const scandiPoly: Array<[number, number]> = [
      [-0.4, -3.75], [2.9, -3.8], [3.3, -2.8], [2.35, -2.75], [1.65, -2.95],
      [0.65, -2.65], [0.25, -2.85], [-0.25, -2.65],
    ];
    // Sicily
    const sicilyPoly: Array<[number, number]> = [
      [-0.1, 3.15], [0.4, 3.1], [0.32, 3.45], [-0.15, 3.4],
    ];

    land = [continentPoly, ukPoly, irelandPoly, scandiPoly, anatoliaPoly, sicilyPoly];
    drawLandmass(ctx, land, landGrad, '#58a8c7', '#4a3d2a', REGIONS.europe, night);

    // Danube & Rhine rivers
    drawRiver(ctx, [[-1.7, -1.2], [-1.0, -0.35], [-0.6, 0.3]], '#327ca8', 7);
    drawRiver(ctx, [[0.1, -0.2], [1.4, -0.1], [2.5, 0.6], [3.6, 1.1], [4.5, 1.35]], '#327ca8', 8);

    // Alps, Pyrenees & Carpathians
    drawMountainGlyphs(ctx, [
      [-1.3, 0.85], [-0.9, 0.65], [-0.45, 0.55], [0.0, 0.45], [0.4, 0.35],
      [-0.65, 1.05], [-0.1, 0.9], [0.8, 0.45], [1.25, 0.3],
    ], 'rgba(72, 62, 52, 0.52)', 'rgba(255, 252, 246, 0.72)', 1.2);
    drawMountainGlyphs(ctx, [[-3.55, 1.85], [-3.05, 1.8], [-2.55, 1.75]], 'rgba(84, 62, 42, 0.44)', 'rgba(255,250,240,0.55)', 1.0);
    drawMountainGlyphs(ctx, [[2.9, 1.2], [3.3, 1.4], [3.6, 1.8]], 'rgba(72, 62, 52, 0.4)', 'rgba(255,250,240,0.5)', 0.95);

    drawParchmentGrain(ctx, 0.03);
    drawCompassRose(ctx, 145, MAP_H - 135, 50, '#d4a351');
    drawCartouche(ctx, 'CONTINENTAL EUROPE', 'FERRIES · TUNNELS · STATIONS', MAP_W - 280, 94, 0.88);
  } else {
    // Nordic Express — Iceland, Scandinavian Peninsula, Denmark, Finland, Estonia + Aurora!
    const landGrad = ctx.createLinearGradient(0, 0, MAP_W, MAP_H);
    landGrad.addColorStop(0, '#dbe4ec');
    landGrad.addColorStop(0.5, '#cbd5e1');
    landGrad.addColorStop(1, '#b6c7d4');

    // Subtle northern Aurora Borealis ribbon shimmer along top Arctic ocean
    ctx.save();
    const aur = ctx.createLinearGradient(0, 0, MAP_W, 300);
    aur.addColorStop(0, 'rgba(52, 211, 153, 0.0)');
    aur.addColorStop(0.32, 'rgba(52, 211, 153, 0.22)');
    aur.addColorStop(0.62, 'rgba(56, 189, 248, 0.24)');
    aur.addColorStop(0.85, 'rgba(168, 85, 247, 0.16)');
    aur.addColorStop(1, 'rgba(168, 85, 247, 0.0)');
    ctx.fillStyle = aur;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(MAP_W, 0);
    ctx.lineTo(MAP_W, 250);
    ctx.bezierCurveTo(MAP_W * 0.72, 120, MAP_W * 0.35, 340, 0, 190);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const icelandPoly: Array<[number, number]> = [
      [-5.55, -2.55], [-4.55, -2.8], [-3.85, -2.15], [-4.15, -1.4], [-5.25, -1.45],
    ];
    const scandiPoly: Array<[number, number]> = [
      [-0.2, -3.7], [1.9, -3.55], [3.65, -2.9], [4.9, -2.35], [5.1, 1.9],
      [3.15, 2.05], [2.75, 1.1], [2.45, -0.55], [2.05, -1.65], [1.35, -1.35],
      [1.8, -0.2], [1.9, 1.25], [1.45, 2.75], [0.85, 3.55], [0.1, 3.1],
      [-0.25, 2.0], [-0.85, 1.45], [-1.75, 1.25], [-3.1, 0.9], [-3.25, -0.35],
      [-2.4, -1.9], [-1.25, -2.95],
    ];
    const denmarkPoly: Array<[number, number]> = [
      [-1.0, 2.65], [-0.2, 2.7], [-0.05, 3.65], [-0.9, 3.7],
    ];
    const estoniaPoly: Array<[number, number]> = [
      [3.05, 2.5], [5.15, 2.45], [5.25, 3.75], [2.95, 3.7],
    ];

    land = [scandiPoly, icelandPoly, denmarkPoly, estoniaPoly];
    drawLandmass(ctx, land, landGrad, '#67b5d4', '#334e68', REGIONS.nordic, night);

    // Finnish inland lakes
    ctx.save();
    ctx.fillStyle = '#1f5e84';
    for (const [lx, lz, rx, ry] of [
      [3.55, -0.4, 24, 34],
      [3.95, 0.65, 20, 28],
      [2.85, 0.55, 16, 22],
      [3.65, 1.0, 18, 16],
    ]) {
      const [px, py] = toPx(lx, lz);
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Frosted Scandinavian mountain spine
    drawMountainGlyphs(ctx, [
      [-1.6, -2.3], [-1.0, -2.1], [-0.3, -2.5], [0.4, -2.1], [-2.1, -0.9],
      [-1.8, -0.2], [-2.3, 0.0], [0.95, -1.9],
    ], 'rgba(51, 78, 104, 0.45)', 'rgba(255, 255, 255, 0.85)', 1.2);

    drawParchmentGrain(ctx, 0.025);
    drawCompassRose(ctx, 145, MAP_H - 135, 50, '#d4a351');
    drawCartouche(ctx, 'NORDIC EXPRESS', 'FAST 20-TRAIN ARCTIC EDITION', 445, MAP_H - 102, 0.9);
  }

  // Ornate outer walnut-brass cartographic border
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, MAP_W - 24, MAP_H - 24);
  ctx.strokeStyle = '#d4a351';
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, MAP_W - 60, MAP_H - 60);
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, MAP_W - 84, MAP_H - 84);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { texture: tex, mask: createLandMask(land) };
}
