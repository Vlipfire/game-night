/**
 * Material and geometry pass from the aaa-3d-assets skill: no razor edges and
 * no perfectly uniform surfaces. Detail is evaluated in 3D object space, so
 * bevels and extrusions never show stretched textures.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const NOISE_GLSL = /* glsl */ `
  float gnHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float gnNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(gnHash(i), gnHash(i + vec3(1,0,0)), f.x), mix(gnHash(i + vec3(0,1,0)), gnHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(gnHash(i + vec3(0,0,1)), gnHash(i + vec3(1,0,1)), f.x), mix(gnHash(i + vec3(0,1,1)), gnHash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float gnFbm(vec3 p) {
    return gnNoise(p) * 0.52 + gnNoise(p * 2.03 + 7.1) * 0.27 + gnNoise(p * 4.1 + 13.7) * 0.14 + gnNoise(p * 8.3 + 3.3) * 0.07;
  }
  /** 1 while detail at this frequency is resolvable, 0 once it is finer than a pixel. */
  float gnFade(vec3 p, float freq) {
    vec3 w = fwidth(p);
    return 1.0 - smoothstep(0.18, 0.6, max(w.x, max(w.y, w.z)) * freq);
  }
  vec3 gnBump(vec3 viewPos, vec3 n, float h) {
    vec3 sx = dFdx(viewPos), sy = dFdy(viewPos);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - g);
  }
`;

type Finish = 'metal' | 'lacquer' | 'print' | 'matte';

/** Per finish: how the 3D noise field drives colour, roughness and relief. */
const FINISH_GLSL: Record<Finish, string> = {
  // Brushed scratches, worn bright high spots, dull patina in the low ones.
  metal: `
    float gnBrush = gnNoise(vGnPos * vec3(3.0, 90.0, 90.0));
    float gnPat = smoothstep(0.42, 0.7, gnFbm(vGnPos * 4.0));
    diffuseColor.rgb *= mix(1.06, 0.62, gnPat * 0.7);
    float gnRough = 0.12 * gnBrush + 0.26 * gnPat;
    float gnHeight = gnBrush * 0.0012 * gnFade(vGnPos, 90.0) + gnPat * 0.002;`,
  // Painted wood or enamel: orange-peel sheen with handling smudges.
  lacquer: `
    float gnSmudge = gnFbm(vGnPos * 3.2);
    diffuseColor.rgb *= 0.95 + 0.09 * gnSmudge;
    float gnRough = 0.18 * smoothstep(0.4, 0.75, gnSmudge);
    float gnHeight = gnNoise(vGnPos * 26.0) * 0.0016 * gnFade(vGnPos, 26.0);`,
  // Printed card: paper tooth only, so lettering stays readable.
  print: `
    float gnTooth = gnNoise(vGnPos * 60.0);
    diffuseColor.rgb *= 0.93 + 0.1 * gnFbm(vGnPos * 2.0);
    float gnRough = 0.12 * gnTooth;
    float gnHeight = gnTooth * 0.0012 * gnFade(vGnPos, 60.0);`,
  // Stone, clay, timber, foliage: clouding, grain and pits.
  matte: `
    float gnCloud = gnFbm(vGnPos * 5.0);
    float gnGrain = gnFbm(vGnPos * 24.0);
    float gnPit = smoothstep(0.6, 0.78, gnGrain);
    diffuseColor.rgb *= (0.68 + 0.6 * gnCloud) * (0.82 + 0.34 * gnGrain) * (1.0 - 0.35 * gnPit);
    float gnRough = 0.22 * (gnGrain - 0.5) + 0.2 * gnPit;
    float gnHeight = gnCloud * 0.012 + (gnGrain * 0.009 - gnPit * 0.006) * gnFade(vGnPos, 60.0);`,
};

/** Adds object-space surface detail to a standard or physical material. */
export function weather(mat: THREE.MeshStandardMaterial, finish: Finish): void {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGnPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGnPos = position;
        #ifdef USE_INSTANCING
          vGnPos += instanceMatrix[3].xyz * 3.7;
        #else
          vGnPos += modelMatrix[3].xyz * 0.37;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGnPos;\n${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FINISH_GLSL[finish]}`)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gnRough, 0.08, 1.0);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = gnBump(-vViewPosition, normal, gnHeight);',
      );
  };
  mat.customProgramCacheKey = () => `gn-${finish}`;
  mat.userData.weathered = true;
  mat.needsUpdate = true;
}

function finishFor(mat: THREE.MeshStandardMaterial): Finish {
  if (mat.map) return 'print';
  if (mat.metalness >= 0.6) return 'metal';
  if (mat instanceof THREE.MeshPhysicalMaterial && mat.clearcoat > 0.3) return 'lacquer';
  return mat.roughness < 0.4 ? 'lacquer' : 'matte';
}

/**
 * Returns a function that upgrades any meshes not yet processed. Call it each
 * frame: pieces added during play are picked up, processed ones are skipped.
 * It returns true when something that casts a shadow was added, removed or moved.
 */
export function createPolisher(scene: THREE.Scene) {
  const rounded = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

  const bevel = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
    if (geo.type !== 'BoxGeometry') return geo;
    let out = rounded.get(geo);
    if (!out) {
      const { width, height, depth } = (geo as THREE.BoxGeometry).parameters;
      const smallest = Math.min(width, height, depth);
      out = smallest < 0.03 ? geo : new RoundedBoxGeometry(width, height, depth, 2, Math.min(0.04, smallest * 0.25));
      rounded.set(geo, out);
    }
    return out;
  };

  let before = NaN;
  return (): boolean => {
    let sum = 0;
    let n = 0;
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.castShadow) {
        const e = obj.matrixWorld.elements;
        n++;
        sum += (e[12] * 1.31 + e[13] * 2.17 + e[14] * 3.73 + e[0] * 0.91 + e[5] * 1.57 + e[9] * 0.63 + (obj.visible ? 1 : 0)) * (1 + (n % 97) * 0.13);
      }
      if (obj.userData.polished === obj.geometry) return;
      if (!obj.userData.raw) obj.geometry = bevel(obj.geometry);
      obj.userData.polished = obj.geometry;
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!(mat instanceof THREE.MeshStandardMaterial) || mat.transparent || mat.userData.weathered) continue;
        // Glowing parts and materials with their own relief are left alone.
        if (mat.bumpMap || mat.normalMap || mat.emissiveMap) continue;
        if (mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0.5) continue;
        weather(mat, finishFor(mat));
      }
    });
    sum += n * 11;
    const moved = !(Math.abs(sum - before) < 1e-4);
    before = sum;
    return moved;
  };
}
