/** Two sculpted scenes set into the Property Tycoon board, one per free corner of the centre. */
import * as THREE from 'three';
import type { TycoonTheme } from './gameThemes';
import {
  broadleafGeometry, coniferGeometry, cottageGeometry, fbm2, merge, paintedMaterial, ridge2, rockGeometry, scatter, seeded, smooth,
  tint, tuftGeometry, type Placement,
} from './miniatures';
import { NOISE_GLSL } from './polish';

const R = 1.42;
const BASE = 0.17;
export const DIORAMA_CENTRES: Array<[number, number]> = [[2.95, -2.95], [-2.95, 2.95]];

interface Landscape {
  height: (x: number, z: number, r: number, wx: number, wz: number) => number;
  low: string;
  high: string;
  rough?: number;
  trees?: 'fir' | 'leaf';
  treeCount?: number;
  treeColor?: string;
  grass?: [string, string];
  rocks?: number;
  rockColor?: string;
}

const rolling = (amp: number) => (_x: number, _z: number, r: number, wx: number, wz: number) =>
  amp * fbm2(wx * 1.9, wz * 1.9) * smooth(0.2, 1, r);

const LANDSCAPES: Record<TycoonTheme, Landscape> = {
  classic: { height: () => 0, low: '#58564f', high: '#6b685f', trees: 'leaf', treeCount: 22 },
  gatsby: { height: () => 0, low: '#27262b', high: '#3a383d', trees: 'fir', treeCount: 10, treeColor: '#8a8f86' },
  cyber: { height: () => 0, low: '#12162a', high: '#1c2342' },
  coastal: {
    height: (_x, z, r, wx, wz) => (Math.floor(smooth(0.9, -0.9, z) * 5) / 5) * 0.4 * smooth(1, 0.75, r) + 0.03 * fbm2(wx * 3, wz * 3),
    low: '#b8a27a', high: '#d8cbb0', trees: 'leaf', treeCount: 16, treeColor: '#c8d6a0',
  },
  beach: { height: rolling(0.24), low: '#c49a5c', high: '#ecd3a0', grass: ['#93934c', '#bcb468'], rocks: 5, rockColor: '#ffffff' },
  ski: {
    height: (x, z, r, wx, wz) => 0.85 * ridge2(wx * 1.5 + 1, wz * 1.5) * smooth(0.35, -0.75, z * 0.7 - x * 0.7 + 0.1) * smooth(1, 0.72, r),
    low: '#c9d8e8', high: '#ffffff', rough: 0.7, trees: 'fir', treeCount: 46, rocks: 8, rockColor: '#8d97a5',
  },
  dogs: { height: rolling(0.22), low: '#557a2c', high: '#8bab46', trees: 'leaf', treeCount: 9, grass: ['#54782a', '#98b850'], rocks: 5 },
  space: {
    height: (_x, _z, r, wx, wz) => {
      let h = 0.12 * fbm2(wx * 3, wz * 3);
      for (const [cx, cz, cr] of [[0.55, 0.4, 0.42], [-0.6, -0.3, 0.3], [0.1, -0.75, 0.24], [-0.4, 0.7, 0.2]]) {
        const d = Math.hypot((wx % 3) * 0 + _x - cx, _z - cz) / cr;
        h += 0.09 * Math.exp(-((d - 1) ** 2) * 22) - 0.1 * smooth(1, 0.55, d);
      }
      return h * smooth(1, 0.85, r);
    },
    low: '#57555f', high: '#a5a2a8', rocks: 16, rockColor: '#c9c6cc',
  },
};

/** Lit windows in a facade, evaluated in object space. */
function towerMaterial(lamp: string, density: number, metal: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6, metalness: metal });
  mat.userData.weathered = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLamp = { value: new THREE.Color(lamp) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;\nvarying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;\nvN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP;\nvarying vec3 vN;\nuniform vec3 uLamp;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float wall = step(abs(vN.y), 0.4);
        vec2 f = vec2(abs(vN.x) > 0.5 ? vP.z : vP.x, vP.y) * vec2(21.0, 17.0);
        // Windows smaller than a pixel would sparkle, so they melt into an even glow.
        float fine = 1.0 - smoothstep(0.35, 0.8, max(fwidth(f.x), fwidth(f.y)));
        vec2 cell = floor(f), q = abs(fract(f) - 0.5);
        float pane = wall * step(q.x, 0.27) * step(q.y, 0.3);
        float glow = step(${(1 - density).toFixed(2)}, gnHash(vec3(cell, floor(vP.x * 2.0) + 3.0)));
        float lit = mix(wall * 0.1, pane * glow, fine);
        pane *= fine;
        diffuseColor.rgb *= (0.8 + 0.35 * gnFbm(vP * 9.0)) * (1.0 - 0.7 * pane);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, pane);')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLamp * lit * (0.5 + 1.3 * gnHash(vec3(cell, 9.0)));',
      );
  };
  mat.customProgramCacheKey = () => `gn-tower-${density}`;
  return mat;
}

/** Stepped deco towers on a block grid, taller towards the middle. */
function skyline(colors: string[], cap: string, seed: number, max: number): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const parts: THREE.BufferGeometry[] = [];
  const pitch = 0.4;
  for (let i = -4; i <= 4; i++) {
    for (let j = -4; j <= 4; j++) {
      const x = i * pitch;
      const z = j * pitch;
      const r = Math.hypot(x, z);
      if (r > R - 0.28 || (i === 0 && j % 2 !== 0 && r > 0.4)) continue;
      const h = (0.2 + max * (1 - r / R) ** 1.5 * (0.45 + rnd() * 0.85));
      const w = 0.25 + rnd() * 0.05;
      const color = colors[Math.floor(rnd() * colors.length)];
      const box = (bw: number, bh: number, y: number, c = color) => parts.push(tint(new THREE.BoxGeometry(bw, bh, bw).translate(x, y + bh / 2, z), c, 0.75));
      box(w, h * 0.62, 0);
      box(w * 0.76, h * 0.25, h * 0.62);
      box(w * 0.5, h * 0.13, h * 0.87);
      if (h > max * 0.62) parts.push(tint(new THREE.ConeGeometry(w * 0.2, h * 0.24, 8).translate(x, h * 1.12, z), cap));
    }
  }
  return merge(parts);
}

export function addDioramas(scene: THREE.Scene, theme: TycoonTheme, trim: string): void {
  const land = LANDSCAPES[theme];
  const painted = paintedMaterial(land.rough ?? 0.92);
  const rim = new THREE.MeshStandardMaterial({ color: trim, metalness: 0.95, roughness: 0.25 });
  const rimGeo = new THREE.TorusGeometry(R + 0.03, 0.045, 14, 72).rotateX(Math.PI / 2);
  const low = new THREE.Color(land.low);
  const high = new THREE.Color(land.high);

  DIORAMA_CENTRES.forEach(([cx, cz], which) => {
    const rnd = seeded(which * 71 + theme.length * 13);
    const at = (x: number, z: number) => land.height(x, z, Math.hypot(x, z) / R, cx + x, cz + z);
    const geo = new THREE.CircleGeometry(R, 72);
    const rings = new THREE.RingGeometry(0.001, R, 84, 34).rotateX(-Math.PI / 2);
    geo.dispose();
    const p = rings.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const h = at(x, z);
      p.setY(i, h);
      c.copy(low).lerp(high, Math.min(1, fbm2((cx + x) * 5, (cz + z) * 5) * 0.8 + h * 1.6));
      // Bare rock on steep snow
      if (theme === 'ski' && Math.abs(at(x + 0.03, z) - h) + Math.abs(at(x, z + 0.03) - h) > 0.075) c.set('#6b7684');
      col.set([c.r, c.g, c.b], i * 3);
    }
    rings.setAttribute('color', new THREE.BufferAttribute(col, 3));
    rings.computeVertexNormals();
    const ground = new THREE.Mesh(rings, painted);
    const edge = new THREE.Mesh(rimGeo, rim);
    ground.castShadow = ground.receiveShadow = edge.castShadow = true;
    ground.position.set(cx, BASE, cz);
    edge.position.set(cx, BASE, cz);
    scene.add(ground, edge);

    const strew = (count: number, scale: [number, number], inner: number, color?: string) => {
      const list: Placement[] = [];
      for (let i = 0; i < count * 6 && list.length < count; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * (R - 0.12);
        if (r < inner) continue;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (theme === 'ski' && at(x, z) > 0.42) continue;
        list.push({
          x: cx + x, y: BASE + at(x, z) - 0.01, z: cz + z, scale: scale[0] + rnd() * (scale[1] - scale[0]), turn: rnd() * 6,
          color: new THREE.Color(color ?? '#ffffff').multiplyScalar(0.8 + rnd() * 0.4),
        });
      }
      return list;
    };

    const city = theme === 'classic' || theme === 'gatsby' || theme === 'cyber';
    if (city) {
      const colors = { classic: ['#a58a68', '#b9a58a', '#8a5a42', '#7d7d80'], gatsby: ['#3b3a42', '#5a5349', '#26252b'], cyber: ['#1b2440', '#232a55', '#141a30'] }[theme];
      const mesh = new THREE.Mesh(
        skyline(colors, trim, which * 9 + 4, theme === 'classic' ? 1.35 : 1.6),
        towerMaterial(theme === 'cyber' ? (which ? '#ff3fa4' : '#28d7ff') : '#ffb45c', theme === 'cyber' ? 0.5 : 0.3, theme === 'cyber' ? 0.6 : 0.1),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(cx, BASE, cz);
      scene.add(mesh);
    }
    if (theme === 'coastal') {
      const homes = strew(34, [0.8, 1.15], 0).map((s) => ({ ...s, turn: 0.2 }));
      scene.add(scatter(cottageGeometry(0.2, 0.14, 0.15, '#f1ebdd', '#2a6fa3'), painted, homes));
    }
    if (theme === 'ski') {
      scene.add(scatter(cottageGeometry(0.26, 0.14, 0.2, '#7a4c2a', '#eef4fa'), painted, strew(3, [0.9, 1.1], 0.5)));
    }
    if (land.treeCount) {
      const inner = city ? R - 0.32 : 0.45;
      scene.add(scatter(land.trees === 'fir' ? coniferGeometry() : broadleafGeometry(), painted, strew(land.treeCount, [0.22, 0.36], inner, land.treeColor)));
    }
    if (land.grass) scene.add(scatter(tuftGeometry(...land.grass), painted, strew(170, [0.045, 0.1], 0.1), false));
    if (land.rocks) scene.add(scatter(rockGeometry(), painted, strew(land.rocks, [0.06, 0.17], 0.4, land.rockColor)));
  });
}
