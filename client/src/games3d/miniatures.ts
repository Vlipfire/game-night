/**
 * Railway-model scale scenery shared by the sculpted boards: trees, rocks,
 * grass and houses as single merged geometries with vertex colours, so
 * hundreds of them draw in one instanced call.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weather } from './polish';

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// Lattice values are reused heavily, so they are looked up instead of recomputed.
const LATTICE = 512;
const lattice = new Float64Array(LATTICE * LATTICE).fill(-1);
const corner = (x: number, y: number) => {
  const i = x + LATTICE / 2;
  const j = y + LATTICE / 2;
  if (i < 0 || j < 0 || i >= LATTICE || j >= LATTICE) return hash2(x, y);
  const k = j * LATTICE + i;
  if (lattice[k] < 0) lattice[k] = hash2(x, y);
  return lattice[k];
};
export function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const p = corner(ix, iy);
  const q = corner(ix, iy + 1);
  const a = p + (corner(ix + 1, iy) - p) * fx;
  const b = q + (corner(ix + 1, iy + 1) - q) * fx;
  return a + (b - a) * fy;
}
export const fbm2 = (x: number, y: number) =>
  noise2(x, y) * 0.53 + noise2(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.27 + noise2(x * 4.3 + 2.8, y * 4.3 + 9.1) * 0.14 + noise2(x * 8.7, y * 8.7) * 0.06;
/** Sharp crests, for mountain ranges. */
export const ridge2 = (x: number, y: number) => {
  const a = 1 - Math.abs(noise2(x, y) * 2 - 1);
  const b = 1 - Math.abs(noise2(x * 2.2 + 3.7, y * 2.2 + 8.1) * 2 - 1);
  const c = 1 - Math.abs(noise2(x * 4.9 + 1.1, y * 4.9 + 4.4) * 2 - 1);
  return a * a * 0.62 + a * b * 0.28 + c * b * 0.1;
};
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Paints a geometry one colour, darker towards its base as if light were blocked. */
export function tint(geo: THREE.BufferGeometry, hex: string, baseShade = 1): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const col = new THREE.Color(hex);
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - min.y) / Math.max(1e-5, max.y - min.y);
    const k = baseShade + (1 - baseShade) * t;
    out.set([col.r * k, col.g * k, col.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  g.deleteAttribute('uv');
  return g;
}

export const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

/** Fir with drooping, ragged tiers. About one unit tall. */
export function coniferGeometry(seed = 1): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const parts = [tint(new THREE.CylinderGeometry(0.035, 0.055, 0.25, 6).translate(0, 0.12, 0), '#4a301c')];
  const tiers = 6;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const r = 0.33 * (1 - f) + 0.075;
    const cone = new THREE.ConeGeometry(r, 0.3 - f * 0.05, 14, 1, true);
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) continue;
      const k = (i % 2 ? 1.16 : 0.72) * (0.86 + rnd() * 0.28);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) - (i % 2 ? 0.045 : 0), p.getZ(i) * k);
    }
    cone.rotateY(rnd() * 3).translate(0, 0.28 + f * 0.62, 0);
    parts.push(tint(cone, ['#1f4a2c', '#25552f', '#2c6136', '#33693a', '#3d7541', '#4a824a'][t], 0.72));
  }
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}

/** Rounded broadleaf crown of overlapping clumps. */
export function broadleafGeometry(seed = 2): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const parts = [tint(new THREE.CylinderGeometry(0.035, 0.06, 0.4, 6).translate(0, 0.2, 0), '#5a3b22')];
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * Math.PI * 2;
    const r = i === 5 ? 0 : 0.17;
    const s = 0.2 + rnd() * 0.08;
    const blob = new THREE.IcosahedronGeometry(s, 1);
    const p = blob.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const k = 0.84 + 0.32 * hash2(p.getX(j) * 31 + i, p.getY(j) * 17 + p.getZ(j) * 23);
      p.setXYZ(j, p.getX(j) * k, p.getY(j) * k * 0.88, p.getZ(j) * k);
    }
    blob.translate(Math.cos(a) * r, (i === 5 ? 0.72 : 0.54) + rnd() * 0.08, Math.sin(a) * r);
    parts.push(tint(blob, i % 2 ? '#5f8a35' : '#4c7a2d', 0.5));
  }
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}

export function rockGeometry(seed = 3, color = '#7d7a74'): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.5, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.7 + 0.5 * hash2(Math.round(p.getX(i) * 50) + seed, Math.round(p.getY(i) * 50) * 3 + Math.round(p.getZ(i) * 50) * 7);
    p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.72, p.getZ(i) * k);
  }
  const out = tint(g, color, 0.55);
  out.computeVertexNormals();
  return out;
}

/** A few bent blades. */
export function tuftGeometry(low: string, high: string, blades = 5): THREE.BufferGeometry {
  const rnd = seeded(blades * 17);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < blades; i++) {
    const blade = new THREE.ConeGeometry(0.075, 1, 3, 1, true).translate(0, 0.5, 0);
    blade.rotateZ((rnd() - 0.5) * 0.8).rotateY(rnd() * 6.3).translate((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4);
    parts.push(tint(blade, i % 2 ? low : high, 0.45));
  }
  return merge(parts);
}

/** Gabled cottage, origin at ground centre; roof ridge runs along x. */
export function cottageGeometry(w: number, h: number, d: number, wall: string, roof: string): THREE.BufferGeometry {
  const gable = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2, h), new THREE.Vector2(0, h + d * 0.55), new THREE.Vector2(-d / 2, h)]);
  const body = new THREE.ExtrudeGeometry(gable, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2);
  const parts = [tint(body, wall, 0.7)];
  const slope = Math.hypot(d * 0.5, d * 0.55) * 1.22;
  const tilt = Math.atan2(d * 0.55, d * 0.5);
  for (const s of [-1, 1]) {
    const slab = new THREE.BoxGeometry(w * 1.14, d * 0.07, slope).rotateX(s * tilt);
    parts.push(tint(slab.translate(0, h + d * 0.55 * 0.47, s * d * 0.28), roof, 0.8));
  }
  parts.push(tint(new THREE.BoxGeometry(d * 0.16, d * 0.42, d * 0.16).translate(w * 0.28, h + d * 0.55, d * 0.1), '#6d5a4c'));
  const door = new THREE.BoxGeometry(w * 0.18, h * 0.62, d * 0.03).translate(-w * 0.12, h * 0.31, d / 2);
  const win = new THREE.BoxGeometry(w * 0.17, h * 0.28, d * 0.03).translate(w * 0.24, h * 0.55, d / 2);
  parts.push(tint(door, '#3c2516'), tint(win, '#f6c56a'));
  parts.push(tint(door.clone().rotateY(Math.PI), '#3c2516'), tint(win.clone().rotateY(Math.PI), '#f6c56a'));
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}

export function paintedMaterial(roughness = 0.9, metalness = 0): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness, metalness });
  weather(mat, 'matte');
  return mat;
}

export interface Placement {
  x: number;
  y: number;
  z: number;
  scale: number;
  turn?: number;
  /** Multiplies the vertex colours. */
  color?: THREE.Color;
}

export function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, spots: Placement[], shadow = true): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length));
  mesh.count = spots.length;
  const o = new THREE.Object3D();
  const white = new THREE.Color(1, 1, 1);
  spots.forEach((s, i) => {
    o.position.set(s.x, s.y, s.z);
    o.rotation.set(0, s.turn ?? i * 2.4, 0);
    o.scale.setScalar(s.scale);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, s.color ?? white);
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.raycast = () => {}; // scenery never blocks a tap
  return mesh;
}

/** Clear resin sea: lit and reflective like everything else, with moving ripples and shore foam. */
export function createSeaMaterial(opts: {
  shore: THREE.Texture;
  extent: number;
  deep: string;
  shallow: string;
}): { material: THREE.MeshPhysicalMaterial; time: { value: number }; setShore: (t: THREE.Texture) => void } {
  const time = { value: 0 };
  const shore = { value: opts.shore };
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.07, metalness: 0, transparent: true, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.75,
  });
  material.userData.weathered = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: time, tShore: shore, uExtent: { value: opts.extent },
      uDeep: { value: new THREE.Color(opts.deep) }, uShallow: { value: new THREE.Color(opts.shallow) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vW;
        uniform float uTime, uExtent;
        uniform sampler2D tShore;
        uniform vec3 uDeep, uShallow;
        float seaH(vec2 p) {
          float h = 0.0, a = 0.5;
          vec2 q = p;
          for (int i = 0; i < 4; i++) {
            q = mat2(0.8, 0.6, -0.6, 0.8) * q * 1.9 + vec2(uTime * 0.16, -uTime * 0.11);
            h += a * (sin(q.x + sin(q.y * 0.7)) * sin(q.y + sin(q.x * 0.8)));
            a *= 0.52;
          }
          return h;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float shore = texture2D(tShore, vW.xz / (2.0 * uExtent) + 0.5).r * 4.0;
        float hh = seaH(vW.xz * 1.3);
        float shallow = exp(-shore * 2.1);
        diffuseColor.rgb = mix(uDeep, uShallow, shallow);
        diffuseColor.a = mix(0.97, 0.42, smoothstep(0.55, 0.0, shore));
        // Two lapping foam lines, broken up by the swell
        float lace = 0.5 + 0.5 * sin(shore * 24.0 - uTime * 1.3 + hh * 3.5);
        float froth = smoothstep(0.35, 0.8, 0.5 + 0.5 * seaH(vW.xz * 4.3 + 7.0));
        float foam = smoothstep(0.42, 0.03, shore) * smoothstep(0.55, 0.95, lace) * (0.35 + 0.65 * froth);
        foam = max(foam, smoothstep(0.07, 0.0, shore + hh * 0.03) * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.88), foam);
        diffuseColor.a = mix(diffuseColor.a, 0.95, foam);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += foam * 0.7;')
      .replace(
        '#include <normal_fragment_maps>',
        `float e = 0.02;
        float h0 = seaH(vW.xz * 2.3), hx = seaH((vW.xz + vec2(e, 0.0)) * 2.3), hz = seaH((vW.xz + vec2(0.0, e)) * 2.3);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-(hx - h0) / e * 0.04, 1.0, -(hz - h0) / e * 0.04)), 0.0)).xyz);`,
      )
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normal;');
  };
  material.customProgramCacheKey = () => 'gn-sea';
  return {
    material,
    time,
    setShore(t) {
      shore.value.dispose();
      shore.value = t;
    },
  };
}

/** Distance-to-shore lookup for the sea shader. `dist` is positive over water. */
export function bakeShore(dist: (x: number, z: number) => number, extent: number, size = 224): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const d = dist(((i + 0.5) / size - 0.5) * 2 * extent, ((j + 0.5) / size - 0.5) * 2 * extent);
      data[(j * size + i) * 4] = Math.max(0, Math.min(255, (d / 4) * 255));
      data[(j * size + i) * 4 + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
