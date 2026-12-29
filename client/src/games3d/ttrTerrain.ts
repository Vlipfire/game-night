/** The printed railway map, risen into relief: coastlines, ranges, forests and towns. */
import * as THREE from 'three';
import type { TtrCityDef, TtrEdition, TtrRouteDef } from '@shared/games/ticketToRide';
import {
  broadleafGeometry, coniferGeometry, cottageGeometry, fbm2, paintedMaterial, ridge2, rockGeometry, scatter, seeded, smooth, type Placement,
} from './miniatures';
import { FORESTS, MAP_SIZE, sampleLand, type LandMask } from './ttrMapArt';

export const LAND_Y = 0.14;
const SEA_Y = 0.055;

/** Mountain ranges as [points, half width, height]. */
const RANGES: Record<TtrEdition, Array<[Array<[number, number]>, number, number]>> = {
  usa: [
    [[[-3.5, -3], [-3.0, -1.7], [-2.2, -0.6], [-1.9, 0.6], [-1.9, 2.1]], 0.95, 0.72],
    [[[-4.75, -2.6], [-4.8, -1], [-4.6, 0.4], [-4.3, 1.3]], 0.42, 0.42],
    [[[3.1, 1.0], [3.9, -0.1], [4.5, -1.4], [5.1, -2.3]], 0.5, 0.3],
  ],
  europe: [
    [[[-1.5, 0.95], [-0.3, 0.6], [1.3, 0.35]], 0.62, 0.72],
    [[[-3.7, 1.75], [-2.4, 1.75]], 0.42, 0.5],
    [[[2.5, -0.4], [3.4, 0.5], [3.5, 1.7]], 0.55, 0.46],
    [[[0.0, 1.5], [0.4, 2.7]], 0.3, 0.3],
    [[[0.1, -3.5], [2.6, -3.5]], 0.4, 0.4],
    [[[-4.3, -3.2], [-4.1, -2.0]], 0.35, 0.3],
  ],
  nordic: [
    [[[-2.6, 0.6], [-1.9, -1.0], [-0.8, -2.4], [0.8, -3.1]], 0.8, 0.72],
    [[[-5.2, -2.2], [-4.3, -1.8]], 0.5, 0.5],
    [[[1.2, -2.6], [2.8, -2.4]], 0.5, 0.32],
  ],
};

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

export function buildRailwayRelief(
  edition: TtrEdition,
  cities: TtrCityDef[],
  routes: TtrRouteDef[],
  mapTex: THREE.Texture,
  mask: LandMask,
  night: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const byId = new Map(cities.map((c) => [c.id, c]));
  const lines = routes.map((r) => [byId.get(r.from)!, byId.get(r.to)!] as const);
  const clearance = (x: number, z: number) => {
    let d = 9;
    for (const [a, b] of lines) d = Math.min(d, segDist(x, z, a.x, a.z, b.x, b.z));
    return d;
  };
  const town = (x: number, z: number) => Math.min(...cities.map((c) => Math.hypot(c.x - x, c.z - z)));

  /** Height above the land plane, already flattened under track and towns. */
  const hills = (x: number, z: number, land: number) => {
    if (land <= 0.55) return 0;
    const clear = clearance(x, z);
    if (clear <= 0.17) return 0;
    const open = smooth(0.17, 0.46, clear) * smooth(0.34, 0.62, town(x, z)) * smooth(0.55, 1, land);
    if (open === 0) return 0;
    let range = 0;
    for (const [pts, width, height] of RANGES[edition]) {
      let d = 9;
      for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
      range = Math.max(range, height * smooth(width, width * 0.15, d));
    }
    return open * (range * (0.12 + ridge2(x * 2.3, z * 2.3 + 5)) + 0.09 * fbm2(x * 1.6, z * 1.6));
  };

  const { w, d } = MAP_SIZE;
  const nx = 300;
  const nz = 196;
  const geo = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const rock = new THREE.Color(night ? '#4a536e' : '#6b6561');
  const snow = new THREE.Color(night ? '#a9b8dd' : '#ffffff').multiplyScalar(1.7);
  const heights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const land = sampleLand(mask, x, z);
    const h = hills(x, z, land);
    heights[i] = h;
    pos.setY(i, SEA_Y + (LAND_Y - SEA_Y) * smooth(0.25, 0.75, land) + h + land * 0.012 * (fbm2(x * 5, z * 5) - 0.5));
    c.setScalar(1).lerp(rock, smooth(0.08, 0.24, h) * 0.9).lerp(snow, smooth(0.31, 0.42, h + 0.12 * fbm2(x * 7, z * 7)));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // Land is dry paper and paint; the sea is poured varnish.
  const mat = new THREE.MeshPhysicalMaterial({
    map: mapTex, vertexColors: true, color: '#c9c0ae', roughness: 1, roughnessMap: mask.roughness,
  });
  const relief = new THREE.Mesh(geo, mat);
  relief.castShadow = relief.receiveShadow = true;
  group.add(relief);

  const groundAt = (x: number, z: number) =>
    LAND_Y + hills(x, z, sampleLand(mask, x, z)) - 0.012;

  const rnd = seeded(edition.length * 131);
  const dusk = night ? 0.6 : 1;
  const firs: Placement[] = [];
  const leaves: Placement[] = [];
  const rocks: Placement[] = [];
  for (const [fx, fz, r, dense] of FORESTS[edition]) {
    const count = dense ? 95 : 22;
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = Math.sqrt(rnd()) * r;
      const x = fx + Math.cos(a) * rad;
      const z = fz + Math.sin(a) * rad;
      if (sampleLand(mask, x, z) < 0.96 || clearance(x, z) < 0.25 || town(x, z) < 0.5) continue;
      const conifer = edition === 'nordic' || dense ? rnd() < 0.72 : rnd() < 0.2;
      (conifer ? firs : leaves).push({
        x, y: groundAt(x, z), z, scale: 0.15 + rnd() * 0.12, turn: rnd() * 6, color: new THREE.Color().setScalar((0.8 + rnd() * 0.45) * dusk),
      });
    }
  }
  for (const [pts] of RANGES[edition]) {
    for (const [x0, z0] of pts) {
      for (let i = 0; i < 12; i++) {
        const x = x0 + (rnd() - 0.5) * 1.3;
        const z = z0 + (rnd() - 0.5) * 1.1;
        if (sampleLand(mask, x, z) < 0.96 || clearance(x, z) < 0.24 || town(x, z) < 0.45) continue;
        rocks.push({ x, y: groundAt(x, z), z, scale: 0.04 + rnd() * 0.08, turn: rnd() * 6, color: new THREE.Color().setScalar(dusk) });
      }
    }
  }

  // Every stop is a small town, built where the track is not
  const homes: Placement[][] = [[], [], []];
  for (const city of cities) {
    let placed = 0;
    for (let i = 0; i < 26 && placed < 7; i++) {
      const a = i * 2.39996 + city.x;
      const r = 0.29 + (i % 5) * 0.045;
      const x = city.x + Math.cos(a) * r;
      const z = city.z + Math.sin(a) * r;
      if (sampleLand(mask, x, z) < 0.9 || clearance(x, z) < 0.2) continue;
      if (homes.some((l) => l.some((p) => Math.hypot(p.x - x, p.z - z) < 0.13))) continue;
      homes[placed % 3].push({ x, y: LAND_Y - 0.004, z, scale: 0.85 + rnd() * 0.35, turn: -a + Math.PI / 2, color: new THREE.Color().setScalar(night ? 0.8 : 1) });
      placed++;
    }
  }

  const painted = paintedMaterial(0.88);
  group.add(
    scatter(coniferGeometry(), painted, firs),
    scatter(broadleafGeometry(), painted, leaves),
    scatter(rockGeometry(), painted, rocks),
    scatter(cottageGeometry(0.13, 0.075, 0.095, '#d8c7a4', '#9a4a30'), painted, homes[0]),
    scatter(cottageGeometry(0.11, 0.11, 0.09, '#c49a72', '#4b4e57'), painted, homes[1]),
    scatter(cottageGeometry(0.1, 0.06, 0.08, '#b5654a', '#6a3b28'), painted, homes[2]),
  );
  return group;
}
