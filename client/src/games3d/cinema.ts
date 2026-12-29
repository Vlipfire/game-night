/**
 * Film look for the tabletop: a small image pipeline that replaces the direct
 * canvas render. HDR scene -> contact occlusion -> lens blur -> bloom -> grade.
 *
 * It measures its own frame time and drops effects on slower tablets.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const DEPTH = /* glsl */ `
  uniform highp sampler2D tDepth;
  uniform mat4 uProjInv;
  vec3 viewPos(vec2 uv) {
    vec4 p = uProjInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }
`;

const AO_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${DEPTH}
  uniform vec2 uTexel;
  uniform float uScale;
  float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec3 p = viewPos(vUv);
    if (p.z < -55.0) { gl_FragColor = vec4(1.0); return; }
    // Pick the flatter neighbour on each axis so silhouettes keep clean normals.
    vec3 r = viewPos(vUv + vec2(uTexel.x, 0.0)) - p, l = p - viewPos(vUv - vec2(uTexel.x, 0.0));
    vec3 u = viewPos(vUv + vec2(0.0, uTexel.y)) - p, d = p - viewPos(vUv - vec2(0.0, uTexel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float a0 = hash(gl_FragCoord.xy) * 6.2832;
    float occ = 0.0;
    const int N = 14;
    for (int i = 0; i < N; i++) {
      float f = (float(i) + 0.5) / float(N);
      float a = a0 + float(i) * 2.39996;
      // Two radii in one spiral: tight creases and broad contact shadow.
      float rad = mix(0.05, 0.75, f * f);
      vec2 o = vec2(cos(a), sin(a)) * rad * uScale / -p.z;
      o.x *= uTexel.x / uTexel.y;
      vec3 v = viewPos(vUv + o) - p;
      float dist = length(v);
      occ += max(0.0, dot(n, v / max(dist, 1e-4)) - 0.12) * smoothstep(1.3, 0.2, dist);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - occ * 2.1 / float(N), 0.0, 1.0)), 1.0);
  }
`;

/** Depth-aware smoothing of the raw occlusion, at half size. */
const AO_BLUR_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${DEPTH}
  uniform sampler2D tAo;
  uniform vec2 uTexel;
  void main() {
    float z = viewPos(vUv).z, ao = 0.0, wsum = 0.0;
    for (int x = -2; x <= 1; x++) for (int y = -2; y <= 1; y++) {
      vec2 q = vUv + (vec2(float(x), float(y)) + 0.5) * uTexel;
      float w = exp(-abs(viewPos(q).z - z) * 5.0) + 1e-4;
      ao += texture2D(tAo, q).r * w;
      wsum += w;
    }
    gl_FragColor = vec4(vec3(ao / wsum), 1.0);
  }
`;

/** Disc-shaped blur, weighted to highlights so lamps open into bokeh. */
const BOKEH_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 uTexel;
  uniform float uRadius;
  void main() {
    vec3 sum = vec3(0.0);
    float wsum = 0.0;
    const int N = 44;
    float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
    for (int i = 0; i < N; i++) {
      float r = sqrt((float(i) + 0.5) / float(N));
      float a = spin + float(i) * 2.39996;
      vec3 c = min(texture2D(tColor, vUv + vec2(cos(a), sin(a)) * r * uRadius * uTexel).rgb, vec3(4.5));
      float w = 1.0 + dot(c, vec3(0.6));
      sum += c * w;
      wsum += w;
    }
    gl_FragColor = vec4(sum / wsum, 1.0);
  }
`;

const BRIGHT_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 uTexel;
  void main() {
    vec3 c = vec3(0.0);
    for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2)
      c += min(texture2D(tColor, vUv + vec2(float(x), float(y)) * uTexel).rgb, vec3(10.0)) * 0.25;
    float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(1.0, 2.0, l), 1.0);
  }
`;

const BLUR_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 uStep;
  void main() {
    vec3 c = texture2D(tColor, vUv).rgb * 0.1964;
    c += (texture2D(tColor, vUv + uStep * 1.41).rgb + texture2D(tColor, vUv - uStep * 1.41).rgb) * 0.2969;
    c += (texture2D(tColor, vUv + uStep * 3.29).rgb + texture2D(tColor, vUv - uStep * 3.29).rgb) * 0.0945;
    c += (texture2D(tColor, vUv + uStep * 5.18).rgb + texture2D(tColor, vUv - uStep * 5.18).rgb) * 0.0104;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const FINAL_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${DEPTH}
  uniform sampler2D tColor, tAo, tBokeh, tBloom;
  uniform vec2 uAoTexel;
  uniform float uFocus, uTime, uExposure, uUseAo, uUseBokeh, uSharpen;
  uniform vec2 uPixel;
  uniform vec3 uShadowTint, uHighTint;

  // ACES fit (Stephen Hill)
  vec3 aces(vec3 c) {
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
  }
  void main() {
    vec3 col = texture2D(tColor, vUv).rgb;
    if (uSharpen > 0.0) {
      // Restore lettering softened by upscaling; clamped to neighbours, so no halos.
      vec3 a = texture2D(tColor, vUv + vec2(uPixel.x, 0.0)).rgb, b = texture2D(tColor, vUv - vec2(uPixel.x, 0.0)).rgb;
      vec3 c = texture2D(tColor, vUv + vec2(0.0, uPixel.y)).rgb, d = texture2D(tColor, vUv - vec2(0.0, uPixel.y)).rgb;
      vec3 lo = min(col, min(min(a, b), min(c, d))), hi = max(col, max(max(a, b), max(c, d)));
      col = clamp(col + (col * 4.0 - a - b - c - d) * uSharpen, lo, hi);
    }
    vec3 vp = viewPos(vUv);
    float dist = length(vp);
    if (uUseAo > 0.5) {
      float ao = 0.0, wsum = 0.0;
      for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) {
        vec2 q = vUv + (vec2(float(x), float(y)) - 0.5) * uAoTexel;
        float w = exp(-abs(viewPos(q).z - vp.z) * 5.0) + 1e-4;
        ao += texture2D(tAo, q).r * w;
        wsum += w;
      }
      ao = ao / wsum;
      ao = mix(ao * ao, 1.0, smoothstep(1.2, 4.0, dot(col, vec3(0.333)))); // lights stay clean
      // Coloured occlusion: deep corners go warm brown rather than grey.
      col *= mix(vec3(0.22, 0.16, 0.13) + ao * vec3(0.78, 0.84, 0.87), vec3(1.0), ao);
    }
    if (uUseBokeh > 0.5) {
      float coc = smoothstep(uFocus * 0.6, uFocus * 1.5, dist - uFocus) + 0.5 * smoothstep(uFocus * 0.45, uFocus * 0.75, uFocus - dist);
      col = mix(col, texture2D(tBokeh, vUv).rgb, clamp(coc, 0.0, 1.0));
    }
    col += texture2D(tBloom, vUv).rgb * 0.34;

    vec2 q = vUv - 0.5;
    col *= 1.0 - smoothstep(0.32, 0.95, length(q * vec2(1.0, 0.9))) * 0.62;
    col = aces(col * uExposure);
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, 1.1);
    col *= mix(uShadowTint, uHighTint, smoothstep(0.0, 0.75, l));
    col = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
    float grain = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    col += grain * 0.022 * (1.0 - l * 0.6);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface CinemaOptions {
  exposure?: number;
  /** Names the board, so its quality level is remembered. */
  board?: string;
  shadowTint?: string;
  highTint?: string;
}

export interface Cinema {
  /** `moved` is true when a shadow caster changed since the last frame. */
  render: (scene: THREE.Scene, camera: THREE.PerspectiveCamera, moved: boolean) => void;
  /** Builds every shader in the background; resolves when drawing will not stall. */
  prepare: (scene: THREE.Scene, camera: THREE.Camera) => Promise<void>;
  dispose: () => void;
}

/**
 * Quality ladder. Sharpness goes last, since lettering suffers most: first
 * slightly fewer pixels, then no lens blur or occlusion, then a safety net.
 */
const LEVELS = [
  { scale: 1, rich: true },
  { scale: 0.88, rich: true },
  { scale: 0.76, rich: true },
  { scale: 0.7, rich: false },
  { scale: 0.5, rich: false },
];
const LAST = LEVELS.length - 1;
const STORE = 'gn-quality-v2';
/** Frames ignored while a board settles, so loading never costs quality. */
const WARM_UP = 45;

/** What each board has settled on, remembered so the next visit starts there. */
function readLearned(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

/** localStorage 'gn-quality' = 0..4 pins a level, for testing. */
function pinnedLevel(): number | null {
  try {
    const v = localStorage.getItem('gn-quality');
    return v === null ? null : Math.max(0, Math.min(LAST, Number(v) || 0));
  } catch {
    return null;
  }
}

export function createCinema(renderer: THREE.WebGLRenderer, opts: CinemaOptions = {}): Cinema {
  const draw = renderer.render.bind(renderer);
  const half = { type: THREE.HalfFloatType, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const aoSoft = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const bokeh = new THREE.WebGLRenderTarget(4, 4, half);
  const bloomA = new THREE.WebGLRenderTarget(4, 4, half);
  const bloomB = new THREE.WebGLRenderTarget(4, 4, half);

  const material = (fragmentShader: string, uniforms: Record<string, unknown>) =>
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  const projInv = new THREE.Matrix4();
  const aoMat = material(AO_FRAG, {
    tDepth: main.depthTexture, uProjInv: projInv, uTexel: new THREE.Vector2(), uScale: 1,
  });
  const aoBlurMat = material(AO_BLUR_FRAG, { tDepth: main.depthTexture, uProjInv: projInv, tAo: ao.texture, uTexel: new THREE.Vector2() });
  const bokehMat = material(BOKEH_FRAG, { tColor: main.texture, uTexel: new THREE.Vector2(), uRadius: 11 });
  const brightMat = material(BRIGHT_FRAG, { tColor: main.texture, uTexel: new THREE.Vector2() });
  const blurMat = material(BLUR_FRAG, { tColor: null, uStep: new THREE.Vector2() });
  const finalMat = material(FINAL_FRAG, {
    tColor: main.texture, tDepth: main.depthTexture, tAo: aoSoft.texture, tBokeh: bokeh.texture, tBloom: bloomA.texture,
    uProjInv: projInv, uAoTexel: new THREE.Vector2(), uFocus: 13, uTime: 0,
    uExposure: opts.exposure ?? 1, uUseAo: 1, uUseBokeh: 1, uSharpen: 0, uPixel: new THREE.Vector2(),
    uShadowTint: new THREE.Color(opts.shadowTint ?? '#f1f4ff'),
    uHighTint: new THREE.Color(opts.highTint ?? '#fffaf0'),
  });
  const quad = new FullScreenQuad();
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const pass = (mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    quad.render({ render: draw } as unknown as THREE.WebGLRenderer);
  };

  const pinned = pinnedLevel();
  const board = opts.board ?? 'board';
  const learned = readLearned();
  // A board not seen before starts one step above the lowest any other needed.
  let level = pinned ?? learned[board] ?? Math.max(0, ...Object.values(learned).map((l) => l - 1));
  let last = 0;
  let slow = 16;
  let frames = 0;
  let shaded = false;
  let sized = '';
  const buffer = new THREE.Vector2();

  return {
    async prepare(scene, camera) {
      // Programs depend on the target they draw into, so compile against ours.
      renderer.setRenderTarget(main);
      const ready = renderer.compileAsync(scene, camera);
      const stage = new THREE.Scene();
      for (const m of [aoMat, aoBlurMat, bokehMat, brightMat, blurMat]) stage.add(new THREE.Mesh(quadGeo, m));
      const ready2 = renderer.compileAsync(stage, camera);
      renderer.setRenderTarget(null);
      const out = new THREE.Scene();
      out.add(new THREE.Mesh(quadGeo, finalMat));
      await Promise.all([ready, ready2, renderer.compileAsync(out, camera)]);
    },
    render(scene, camera, moved) {
      const now = performance.now();
      const frame = now - last;
      last = now;
      if (pinned === null && frame > 5 && !document.hidden && ++frames > WARM_UP) {
        // Capped, so one long pause (a tab switch, a load) cannot trip it.
        slow = slow * 0.96 + Math.min(frame, 120) * 0.04;
        if (slow > 36 && level < LAST) {
          level++;
          slow = 16;
          frames = WARM_UP - 10;
          try {
            localStorage.setItem(STORE, JSON.stringify({ ...readLearned(), [board]: level }));
          } catch {
            // Storage full or blocked: it will simply be learned again.
          }
        }
      }
      const { scale: k, rich } = LEVELS[level];

      renderer.getDrawingBufferSize(buffer);
      const w = Math.max(2, Math.round(buffer.x * k));
      const h = Math.max(2, Math.round(buffer.y * k));
      const key = `${w}x${h}`;
      if (key !== sized) {
        sized = key;
        main.setSize(w, h);
        ao.setSize(w >> 1, h >> 1);
        aoSoft.setSize(w >> 1, h >> 1);
        bokeh.setSize(Math.ceil(w / 3), Math.ceil(h / 3)); // it is a blur: a third is plenty
        bloomA.setSize(w >> 2, h >> 2);
        bloomB.setSize(w >> 2, h >> 2);
        aoMat.uniforms.uTexel.value.set(2 / w, 2 / h);
        aoBlurMat.uniforms.uTexel.value.set(2 / w, 2 / h);
        bokehMat.uniforms.uTexel.value.set(2 / w, 2 / h);
        finalMat.uniforms.uPixel.value.set(1 / w, 1 / h);
        finalMat.uniforms.uSharpen.value = k < 1 ? 0.22 : 0;
        bokehMat.uniforms.uRadius.value = (h / 800) * 9;
        brightMat.uniforms.uTexel.value.set(1 / w, 1 / h);
        finalMat.uniforms.uAoTexel.value.set(2 / w, 2 / h);
      }

      // The lamp never moves, so shadows are redrawn only when a piece does.
      renderer.shadowMap.autoUpdate = false;
      if (moved || !shaded) renderer.shadowMap.needsUpdate = true;

      renderer.setRenderTarget(main);
      draw(scene, camera);
      shaded = true;

      projInv.copy(camera.projectionMatrixInverse);
      if (rich) {
        aoMat.uniforms.uScale.value = camera.projectionMatrix.elements[5] * 0.5;
        pass(aoMat, ao);
        pass(aoBlurMat, aoSoft);
        pass(bokehMat, bokeh);
      }
      pass(brightMat, bloomA);
      for (const spread of [1, 2.4]) {
        blurMat.uniforms.tColor.value = bloomA.texture;
        blurMat.uniforms.uStep.value.set((4 * spread) / w, 0);
        pass(blurMat, bloomB);
        blurMat.uniforms.tColor.value = bloomB.texture;
        blurMat.uniforms.uStep.value.set(0, (4 * spread) / h);
        pass(blurMat, bloomA);
      }
      finalMat.uniforms.uUseAo.value = rich ? 1 : 0;
      finalMat.uniforms.uUseBokeh.value = rich ? 1 : 0;
      finalMat.uniforms.uFocus.value = camera.position.length();
      finalMat.uniforms.uTime.value = now / 1000;
      pass(finalMat, null);
    },
    dispose() {
      main.depthTexture?.dispose();
      for (const t of [main, ao, aoSoft, bokeh, bloomA, bloomB]) t.dispose();
      for (const m of [aoMat, aoBlurMat, bokehMat, brightMat, blurMat, finalMat]) m.dispose();
      quadGeo.dispose();
      quad.dispose();
    },
  };
}
