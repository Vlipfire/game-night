/** Sculpted landscape for Island Settlers: one continuous island, not a set of tiles. */
import * as THREE from 'three';
import { HEX_SIZE, type SettlerHex, type SettlerState } from '@shared/games/islandSettlers';
import {
  bakeShore, broadleafGeometry, coniferGeometry, cottageGeometry, fbm2, merge, noise2, paintedMaterial, ridge2,
  rockGeometry, scatter, seeded, smooth, tint, tuftGeometry, type Placement,
} from './miniatures';

export const GROUND_Y = 0.385;
const APOTHEM = (HEX_SIZE * Math.sqrt(3)) / 2;
/** Where the robber stands, kept level on every hex. */
export const ROBBER_SPOT = { x: 0.4, z: 0.34 };

type Terrain = SettlerHex['terrain'];

/** 0 at the centre of a hex, 1 on its border. */
const hexD = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(z) * 0.8660254) / APOTHEM;

/** Relief above the ground line. Borders, the number token and the robber's spot stay flat. */
function relief(t: Terrain, lx: number, lz: number, wx: number, wz: number): number {
  const d = hexD(lx, lz);
  const r = Math.hypot(lx, lz);
  const rim = smooth(0.94, 0.62, d);
  if (t === 'volcano') {
    const cone = smooth(0.95, 0.26, d);
    return cone * 0.8 * (0.86 + 0.2 * ridge2(wx * 3.2, wz * 3.2)) - smooth(0.34, 0.2, r) * 0.1;
  }
  const flat = rim * smooth(0.33, 0.5, r) * smooth(0.17, 0.36, Math.hypot(lx - ROBBER_SPOT.x, lz - ROBBER_SPOT.z));
  switch (t) {
    case 'ore':
      return flat * (0.06 + 0.7 * ridge2(wx * 2.2 + 4, wz * 2.2));
    case 'brick': {
      const m = flat * (0.03 + 0.42 * fbm2(wx * 2.1, wz * 2.1 + 9));
      const step = 0.07;
      return (Math.floor(m / step) + smooth(0.55, 1, (m % step) / step)) * step; // quarry terraces
    }
    case 'desert':
      return flat * (0.07 + 0.1 * Math.sin(wx * 5 + fbm2(wx * 1.6, wz * 1.6) * 7) + 0.1 * fbm2(wx * 2, wz * 2));
    case 'wheat':
      return flat * 0.05 + rim * 0.012 * Math.sin((lx * 0.5 + lz) * 48);
    case 'gold':
      return flat * (0.3 * ridge2(wx * 2.6, wz * 2.6 + 3)) - rim * 0.07 * smooth(0.13, 0.04, Math.abs(lz + 0.55 + 0.13 * Math.sin(lx * 4)));
    default:
      return flat * (0.04 + 0.26 * fbm2(wx * 1.8 + 2, wz * 1.8));
  }
}

const C = (hex: string) => new THREE.Color(hex);
const PAL = {
  path: C('#8d7148'), forest: C('#38522a'), moss: C('#566b31'), meadow: C('#6f9038'), meadowHi: C('#94ab4c'),
  soil: C('#8a6330'), straw: C('#c69a3e'), clay: C('#a04f2c'), clayDark: C('#6f2f1b'), clayHi: C('#c47e4f'),
  rock: C('#615f5e'), rockDark: C('#3d3c3e'), snow: C('#eef1f4'), sand: C('#c9a669'), sandHi: C('#e3c990'),
  basalt: C('#2a2626'), ash: C('#4a4341'), river: C('#2f7f86'), gold: C('#c7952f'), scree: C('#85715a'),
};

function groundColor(t: Terrain, h: number, slope: number, d: number, wx: number, wz: number, lx: number, lz: number, out: THREE.Color) {
  const n = fbm2(wx * 6, wz * 6);
  switch (t) {
    case 'wood': out.copy(PAL.forest).lerp(PAL.moss, n); break;
    case 'sheep': out.copy(PAL.meadow).lerp(PAL.meadowHi, n * 0.8 + h); break;
    case 'wheat': out.copy(PAL.soil).lerp(PAL.straw, 0.5 + 0.5 * Math.sin((lx * 0.5 + lz) * 48)); break;
    case 'brick': out.copy(PAL.clay).lerp(PAL.clayHi, n).lerp(PAL.clayDark, smooth(0.25, 0.9, slope)); break;
    case 'desert': out.copy(PAL.sand).lerp(PAL.sandHi, smooth(0.02, 0.2, h) * 0.8 + n * 0.3); break;
    case 'gold': {
      out.copy(PAL.scree).lerp(PAL.gold, smooth(0.55, 0.75, n) * 0.8);
      out.lerp(PAL.river, smooth(0.12, 0.05, Math.abs(lz + 0.55 + 0.13 * Math.sin(lx * 4))));
      break;
    }
    case 'volcano': out.copy(PAL.basalt).lerp(PAL.ash, n); break;
    case 'ore':
      out.copy(PAL.moss).lerp(PAL.rock, smooth(0.04, 0.16, h)).lerp(PAL.rockDark, smooth(0.7, 1.7, slope) * 0.6);
      out.lerp(PAL.snow, smooth(0.27, 0.4, h + n * 0.14) * smooth(3.4, 1.5, slope));
      break;
  }
  // Worn tracks along every border, where roads get built
  out.lerp(PAL.path, smooth(0.9, 0.975, d + (n - 0.5) * 0.05) * 0.85);
}

const RINGS = 24;

function hexGeometry(hex: SettlerHex): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const color = new THREE.Color();
  const start = (ring: number) => (ring === 0 ? 0 : 1 + 3 * ring * (ring - 1));
  const corner = (i: number) => {
    const a = ((60 * i - 30) * Math.PI) / 180;
    return [HEX_SIZE * Math.cos(a), HEX_SIZE * Math.sin(a)];
  };
  const push = (lx: number, lz: number) => {
    const wx = hex.x + lx;
    const wz = hex.z + lz;
    const h = relief(hex.terrain, lx, lz, wx, wz);
    const e = 0.02;
    const slope = Math.hypot(relief(hex.terrain, lx + e, lz, wx + e, wz) - h, relief(hex.terrain, lx, lz + e, wx, wz + e) - h) / e;
    groundColor(hex.terrain, h, slope, hexD(lx, lz), wx, wz, lx, lz, color);
    pos.push(lx, h, lz);
    col.push(color.r, color.g, color.b);
  };
  push(0, 0);
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let s = 0; s < 6; s++) {
      const [ax, az] = corner(s);
      const [bx, bz] = corner(s + 1);
      for (let k = 0; k < ring; k++) {
        const f = k / ring;
        push(((ax + (bx - ax) * f) * ring) / RINGS, ((az + (bz - az) * f) * ring) / RINGS);
      }
    }
  }
  for (let ring = 1; ring <= RINGS; ring++) {
    const outer = start(ring);
    const inner = start(ring - 1);
    const on = ring * 6;
    const inn = Math.max(1, (ring - 1) * 6);
    for (let s = 0; s < 6; s++) {
      for (let k = 0; k < ring; k++) {
        const o = s * ring + k;
        const i = s * (ring - 1) + k;
        idx.push(outer + o, inner + (i % inn), outer + ((o + 1) % on));
        if (k < ring - 1) idx.push(inner + (i % inn), inner + ((i + 1) % inn), outer + ((o + 1) % on));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Neighbouring hexes meet without a visible crease
  const nrm = g.attributes.normal;
  for (let i = start(RINGS); i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
  return g;
}

/** Signed distance to the coast: negative on land. */
export function shoreDistance(hexes: SettlerHex[]): (x: number, z: number) => number {
  const land = hexes.filter((h) => h.terrain !== 'sea');
  return (x, z) => {
    let best = 1e9;
    for (const h of land) {
      const ax = Math.abs(x - h.x);
      const az = Math.abs(z - h.z);
      best = Math.min(best, Math.max(ax, ax * 0.5 + az * 0.8660254) - APOTHEM);
    }
    if (best <= 0 || best > 2.5) return best; // the coast's wobble only shows near land
    return best + (fbm2(x * 1.7, z * 1.7) - 0.5) * 0.24 * smooth(0, 0.25, best);
  };
}

/** Sandy shelf running from the cliffs down under the water. */
function beachMesh(dist: (x: number, z: number) => number, extent: number, volcanic: boolean): THREE.Mesh {
  const n = 170;
  const g = new THREE.PlaneGeometry(extent * 2, extent * 2, n, n).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const dry = C(volcanic ? '#4d4543' : '#d0b179');
  const wet = C(volcanic ? '#221e1f' : '#8d7447');
  const deep = C('#16313c');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const d = Math.hypot(x, z) > extent ? 4 : dist(x, z); // outside the round tray
    const y = d < 0 ? 0.3 : 0.34 - 0.3 * smooth(0, 0.34, d) - 0.34 * smooth(0.25, 1.3, d);
    p.setY(i, y + (noise2(x * 9, z * 9) - 0.5) * 0.02);
    c.copy(dry).lerp(wet, smooth(0.2, 0.36, d)).lerp(deep, smooth(0.45, 1.4, d));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, paintedMaterial(0.95));
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return mesh;
}

function sheepGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    parts.push(tint(new THREE.IcosahedronGeometry(0.15, 1).translate(Math.cos(a) * 0.17, 0.34 + Math.sin(i * 1.7) * 0.07, Math.sin(a) * 0.09), '#e9e1d0', 0.7));
  }
  parts.push(tint(new THREE.SphereGeometry(0.095, 10, 8).scale(1.25, 1, 0.85).translate(0.36, 0.41, 0), '#2b2623'));
  for (const [x, z] of [[-0.14, -0.08], [0.15, -0.08], [-0.14, 0.08], [0.15, 0.08]]) {
    parts.push(tint(new THREE.CylinderGeometry(0.026, 0.022, 0.24, 6).translate(x, 0.12, z), '#2b2623'));
  }
  return merge(parts);
}

function kilnGeometry(): THREE.BufferGeometry {
  const dome = new THREE.LatheGeometry([[0.0, 0.62], [0.09, 0.6], [0.1, 0.5], [0.2, 0.42], [0.29, 0.26], [0.31, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 20);
  const parts = [tint(dome, '#9c5233', 0.6), tint(new THREE.BoxGeometry(0.16, 0.18, 0.1).translate(0, 0.09, 0.29), '#170d09')];
  for (let i = 0; i < 12; i++) {
    parts.push(tint(new THREE.BoxGeometry(0.12, 0.05, 0.06).translate(0.42 + (i % 2) * 0.13, 0.025 + Math.floor(i / 4) * 0.055, ((i >> 1) % 2) * 0.075 - 0.04), i % 3 ? '#b05a38' : '#8c4229'));
  }
  return merge(parts);
}

function cactusGeometry(): THREE.BufferGeometry {
  const limb = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 5, 10);
  return merge([
    tint(limb(0.09, 0.62).translate(0, 0.4, 0), '#4c7440', 0.6),
    tint(limb(0.055, 0.14).rotateZ(Math.PI / 2).translate(-0.15, 0.4, 0), '#4c7440'),
    tint(limb(0.055, 0.2).translate(-0.25, 0.52, 0), '#5b8449', 0.7),
    tint(limb(0.05, 0.12).rotateZ(Math.PI / 2).translate(0.14, 0.3, 0), '#4c7440'),
    tint(limb(0.05, 0.16).translate(0.22, 0.4, 0), '#5b8449', 0.7),
  ]);
}

export interface IslandModel {
  group: THREE.Group;
  /** One mesh per land hex, tagged with its id, for tapping. */
  tiles: THREE.Mesh[];
  shore: THREE.DataTexture;
}

export function buildIsland(state: SettlerState, extent: number): IslandModel {
  const group = new THREE.Group();
  const tiles: THREE.Mesh[] = [];
  const ground = paintedMaterial(0.92);
  const spots: Record<'fir' | 'leaf' | 'rock' | 'grass' | 'wheat' | 'sheep' | 'barn' | 'kiln' | 'cactus' | 'nugget' | 'crystal', Placement[]> = {
    fir: [], leaf: [], rock: [], grass: [], wheat: [], sheep: [], barn: [], kiln: [], cactus: [], nugget: [], crystal: [],
  };
  const land = state.hexes.filter((h) => h.terrain !== 'sea');

  for (const hex of land) {
    const mesh = new THREE.Mesh(hexGeometry(hex), ground);
    mesh.position.set(hex.x, GROUND_Y, hex.z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData = { kind: 'hex', hexId: hex.id };
    group.add(mesh);
    tiles.push(mesh);

    const rnd = seeded(hex.id * 977 + Math.round(state.startedAt % 1e6));
    /** Random level spot clear of roads, the number token and the robber. */
    const place = (list: Placement[], count: number, scale: [number, number], opts: { gap?: number; max?: number; color?: () => THREE.Color } = {}) => {
      const mine: Placement[] = [];
      for (let tries = 0; mine.length < count && tries < count * 14; tries++) {
        const lx = (rnd() * 2 - 1) * APOTHEM;
        const lz = (rnd() * 2 - 1) * HEX_SIZE;
        if (hexD(lx, lz) > (opts.max ?? 0.8) || Math.hypot(lx, lz) < 0.43) continue;
        if (Math.hypot(lx - ROBBER_SPOT.x, lz - ROBBER_SPOT.z) < 0.24) continue;
        if (mine.some((m) => Math.hypot(m.x - hex.x - lx, m.z - hex.z - lz) < (opts.gap ?? 0))) continue;
        const y = GROUND_Y + relief(hex.terrain, lx, lz, hex.x + lx, hex.z + lz);
        mine.push({
          x: hex.x + lx, y: y - 0.012, z: hex.z + lz,
          scale: scale[0] + rnd() * (scale[1] - scale[0]), turn: rnd() * 6.3, color: opts.color?.(),
        });
      }
      list.push(...mine);
    };
    const shade = (lo = 0.75, hi = 1.2) => () => new THREE.Color().setScalar(lo + rnd() * (hi - lo));

    if (hex.terrain === 'wood') {
      place(spots.fir, 30, [0.26, 0.5], { gap: 0.085, max: 0.84, color: shade() });
      place(spots.leaf, 7, [0.24, 0.36], { gap: 0.12, color: () => new THREE.Color(1 + rnd() * 0.7, 0.85 + rnd() * 0.3, 0.7) });
      place(spots.rock, 4, [0.05, 0.11]);
      place(spots.grass, 50, [0.035, 0.07], { max: 0.88, color: shade(0.6, 1) });
    } else if (hex.terrain === 'sheep') {
      place(spots.sheep, 6, [0.2, 0.25], { gap: 0.2 });
      place(spots.leaf, 3, [0.26, 0.36], { gap: 0.3, color: shade() });
      place(spots.grass, 150, [0.04, 0.085], { max: 0.88, color: shade() });
      place(spots.rock, 3, [0.05, 0.1]);
    } else if (hex.terrain === 'wheat') {
      for (let i = -14; i <= 14; i++) {
        for (let j = -16; j <= 16; j++) {
          const lz = i * 0.0655 * 0.895;
          const lx = j * 0.056 + rnd() * 0.02;
          const z = lz - lx * 0.5;
          if (hexD(lx, z) > 0.86 || Math.hypot(lx, z) < 0.38 || Math.hypot(lx - ROBBER_SPOT.x, z - ROBBER_SPOT.z) < 0.2) continue;
          if (Math.hypot(lx + 0.42, z + 0.42) < 0.24) continue;
          spots.wheat.push({ x: hex.x + lx, y: GROUND_Y, z: hex.z + z, scale: 0.12 + rnd() * 0.05, turn: rnd() * 6, color: shade(0.8, 1.15)() });
        }
      }
      spots.barn.push({ x: hex.x - 0.42, y: GROUND_Y + 0.02, z: hex.z - 0.42, scale: 1, turn: 0.6 });
    } else if (hex.terrain === 'brick') {
      spots.kiln.push({ x: hex.x - 0.42, y: GROUND_Y + relief('brick', -0.42, 0.42, hex.x - 0.42, hex.z + 0.42) - 0.02, z: hex.z + 0.42, scale: 0.6, turn: 0.4 });
      place(spots.rock, 12, [0.05, 0.13], { color: () => new THREE.Color(1.35, 0.72, 0.5) });
      place(spots.grass, 16, [0.03, 0.06], { color: () => new THREE.Color(1.3, 1, 0.6) });
    } else if (hex.terrain === 'ore') {
      place(spots.rock, 14, [0.05, 0.13], { color: shade(0.7, 1) });
      place(spots.crystal, 6, [0.07, 0.13], { max: 0.7 });
      place(spots.fir, 6, [0.16, 0.24], { max: 0.88, gap: 0.1, color: shade(0.7, 0.9) });
    } else if (hex.terrain === 'desert') {
      place(spots.cactus, 4, [0.24, 0.4], { gap: 0.3 });
      place(spots.rock, 6, [0.05, 0.13], { color: () => new THREE.Color(1.4, 1.1, 0.8) });
      place(spots.grass, 12, [0.04, 0.07], { color: () => new THREE.Color(1.5, 1.2, 0.6) });
    } else if (hex.terrain === 'gold') {
      place(spots.nugget, 16, [0.045, 0.11]);
      place(spots.rock, 12, [0.05, 0.13], { color: () => new THREE.Color(1.1, 0.95, 0.75) });
      place(spots.fir, 4, [0.2, 0.3], { gap: 0.15 });
    } else if (hex.terrain === 'volcano') {
      place(spots.rock, 22, [0.05, 0.13], { max: 0.92, color: shade(0.25, 0.45) });
    }
  }

  const plant = paintedMaterial(0.86);
  const stone = paintedMaterial(0.88);
  group.add(
    scatter(coniferGeometry(), plant, spots.fir),
    scatter(broadleafGeometry(), plant, spots.leaf),
    scatter(rockGeometry(), stone, spots.rock),
    scatter(tuftGeometry('#54702c', '#8aa24a'), plant, spots.grass, false),
    scatter(tuftGeometry('#a87b28', '#e0b754', 4), plant, spots.wheat, false),
    scatter(sheepGeometry(), plant, spots.sheep),
    scatter(cottageGeometry(0.34, 0.15, 0.22, '#8e2f22', '#4b3a30'), stone, spots.barn),
    scatter(kilnGeometry(), stone, spots.kiln),
    scatter(cactusGeometry(), plant, spots.cactus),
    scatter(rockGeometry(9), new THREE.MeshStandardMaterial({ color: '#e0a83a', metalness: 1, roughness: 0.24 }), spots.nugget),
    scatter(
      new THREE.OctahedronGeometry(0.5, 0).scale(0.55, 1.5, 0.55),
      new THREE.MeshPhysicalMaterial({ color: '#7fa3c8', metalness: 0.25, roughness: 0.08, clearcoat: 1 }),
      spots.crystal,
    ),
  );

  const dist = shoreDistance(state.hexes);
  group.add(beachMesh(dist, extent, land.some((h) => h.terrain === 'volcano')));
  return { group, tiles, shore: bakeShore(dist, extent) };
}
