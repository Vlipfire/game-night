import * as THREE from 'three';
import { createCinema, type Cinema } from './cinema';
import { createPolisher } from './polish';
import { STUDY_MOODS, buildStudy, createStudyEnvironment } from './study';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBrushedMetalPbr,
  createFeltPbr,
  createMarblePbr,
  createWoodPbr,
  type PbrTextureSet,
} from './pbrTextures';

export type CameraPreset = 'classic' | 'top' | 'p1' | 'p2';
export type StudioTheme = 'walnut' | 'noir' | 'marble' | 'cyber' | 'coastal' | 'volcanic';

export interface CameraTargetSpec {
  theta: number;
  phi: number;
  radius: number;
  target: THREE.Vector3;
}

export interface TabletopContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  dispose: () => void;
  onResize: (cb: () => void) => void;
}

export function applyCrispTexture(
  tex: THREE.CanvasTexture,
  renderer: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTexture(
  baseHex = '#3a261a',
  grainHex = '#24150e',
  size = 512,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle plank bands
  const planks = 4;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (p % 2 === 0 ? 1 : -1) * 7;
    ctx.fillStyle = shade > 0 ? 'rgba(255,215,170,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, p * plankH, size, plankH);

    // Plank seam
    ctx.fillStyle = 'rgba(10,6,4,0.45)';
    ctx.fillRect(0, p * plankH, size, 2);
    ctx.fillStyle = 'rgba(255,220,180,0.06)';
    ctx.fillRect(0, p * plankH + 2, size, 1);
  }

  // Flowing wood grain
  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 140; i++) {
    ctx.globalAlpha = 0.06 + Math.random() * 0.14;
    ctx.lineWidth = 0.8 + Math.random() * 2.2;
    ctx.beginPath();
    const y0 = (i / 140) * size;
    ctx.moveTo(0, y0);
    for (let x = 0; x <= size; x += 24) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.025 + i * 0.7) * 3.8 + Math.cos(x * 0.07 + i) * 1.1);
    }
    ctx.stroke();
  }

  // Subtle wood knots
  for (let k = 0; k < 5; k++) {
    const kx = 40 + Math.random() * (size - 80);
    const ky = 20 + Math.random() * (size - 40);
    const rx = 18 + Math.random() * 20;
    const ry = 6 + Math.random() * 7;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.globalAlpha = 0.14 - ring * 0.025;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(kx, ky, (rx * ring) / 4, (ry * ring) / 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

interface StudioPreset {
  bg: string;
  fog: string;
  ringColor: string;
  ringMetal: number;
  ringRough: number;
  ringEmissive?: string;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  pendantColor: string;
  pendantIntensity: number;
  rimColor: string;
  rimIntensity: number;
  envIntensity: number;
  exposure: number;
  table: (renderer: THREE.WebGLRenderer) => { mat: THREE.MeshStandardMaterial; pbr: PbrTextureSet };
}

function makeTableMat(
  pbr: PbrTextureSet,
  renderer: THREE.WebGLRenderer,
  roughness: number,
  metalness: number,
  bumpScale: number,
  repX = 4,
  repY = 4,
): THREE.MeshStandardMaterial {
  for (const t of [pbr.map, pbr.bumpMap, pbr.roughnessMap]) {
    t.repeat.set(repX, repY);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  pbr.map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: pbr.map,
    bumpMap: pbr.bumpMap,
    bumpScale,
    roughnessMap: pbr.roughnessMap,
    roughness,
    metalness,
  });
}

const STUDIO_PRESETS: Record<StudioTheme, StudioPreset> = {
  walnut: {
    bg: '#120e16',
    fog: '#120e16',
    ringColor: '#d4a351',
    ringMetal: 0.88,
    ringRough: 0.22,
    keyColor: '#fff1d6',
    keyIntensity: 1.85,
    hemiSky: '#fff4e0',
    hemiGround: '#2b2438',
    hemiIntensity: 0.88,
    pendantColor: '#ffd79a',
    pendantIntensity: 18,
    rimColor: '#8ab4f8',
    rimIntensity: 0.68,
    envIntensity: 0.78,
    exposure: 1.15,
    table: (r) => {
      const pbr = createWoodPbr('#3d261a', '#1d110b', 0.45, 512);
      return { mat: makeTableMat(pbr, r, 0.85, 0.08, 0.025, 5, 5), pbr };
    },
  },
  noir: {
    bg: '#090a0f',
    fog: '#090a0f',
    ringColor: '#eab308',
    ringMetal: 0.94,
    ringRough: 0.16,
    keyColor: '#fff6df',
    keyIntensity: 2.05,
    hemiSky: '#e2e8f0',
    hemiGround: '#0f172a',
    hemiIntensity: 0.62,
    pendantColor: '#fde68a',
    pendantIntensity: 20,
    rimColor: '#94a3b8',
    rimIntensity: 0.85,
    envIntensity: 0.88,
    exposure: 1.18,
    table: (r) => {
      const pbr = createMarblePbr('#191b22', '#0b0d12', '#c8a258', 512);
      return { mat: makeTableMat(pbr, r, 0.55, 0.16, 0.012, 3, 3), pbr };
    },
  },
  marble: {
    bg: '#1c2028',
    fog: '#1c2028',
    ringColor: '#c9937e',
    ringMetal: 0.9,
    ringRough: 0.2,
    keyColor: '#ffffff',
    keyIntensity: 1.85,
    hemiSky: '#f8fafc',
    hemiGround: '#475569',
    hemiIntensity: 1.05,
    pendantColor: '#fff7ed',
    pendantIntensity: 14,
    rimColor: '#bae6fd',
    rimIntensity: 0.72,
    envIntensity: 0.92,
    exposure: 1.08,
    table: (r) => {
      const pbr = createMarblePbr('#e5e0d8', '#78808c', '#b89f6d', 512);
      return { mat: makeTableMat(pbr, r, 0.45, 0.06, 0.008, 3, 3), pbr };
    },
  },
  cyber: {
    bg: '#070914',
    fog: '#070914',
    ringColor: '#06b6d4',
    ringMetal: 0.78,
    ringRough: 0.2,
    ringEmissive: '#0891b2',
    keyColor: '#e0f2fe',
    keyIntensity: 1.65,
    hemiSky: '#38bdf8',
    hemiGround: '#1e1b4b',
    hemiIntensity: 0.7,
    pendantColor: '#c084fc',
    pendantIntensity: 16,
    rimColor: '#ec4899',
    rimIntensity: 1.05,
    envIntensity: 0.85,
    exposure: 1.2,
    table: (r) => {
      const pbr = createBrushedMetalPbr('#171e30', '#0a0f1c', 512);
      return { mat: makeTableMat(pbr, r, 0.58, 0.72, 0.014, 4, 4), pbr };
    },
  },
  coastal: {
    bg: '#0d1b2a',
    fog: '#0d1b2a',
    ringColor: '#d4b47c',
    ringMetal: 0.82,
    ringRough: 0.26,
    keyColor: '#fff8e7',
    keyIntensity: 1.95,
    hemiSky: '#bae6fd',
    hemiGround: '#1e3a5f',
    hemiIntensity: 0.95,
    pendantColor: '#ffefd2',
    pendantIntensity: 16,
    rimColor: '#38bdf8',
    rimIntensity: 0.78,
    envIntensity: 0.86,
    exposure: 1.15,
    table: (r) => {
      const pbr = createWoodPbr('#59402e', '#322116', 0.36, 512);
      return { mat: makeTableMat(pbr, r, 0.9, 0.05, 0.028, 4, 4), pbr };
    },
  },
  volcanic: {
    bg: '#160d10',
    fog: '#160d10',
    ringColor: '#f97316',
    ringMetal: 0.7,
    ringRough: 0.28,
    ringEmissive: '#9a3412',
    keyColor: '#ffe4c4',
    keyIntensity: 1.75,
    hemiSky: '#fdba74',
    hemiGround: '#291519',
    hemiIntensity: 0.74,
    pendantColor: '#fb923c',
    pendantIntensity: 18,
    rimColor: '#60a5fa',
    rimIntensity: 0.78,
    envIntensity: 0.8,
    exposure: 1.18,
    table: (r) => {
      const pbr = createFeltPbr('#221b1f', '#140f12', 512);
      return { mat: makeTableMat(pbr, r, 0.95, 0.08, 0.018, 4, 4), pbr };
    },
  },
};

export function createContactShadowMesh(radius: number, opacity = 0.55): THREE.Mesh {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, `rgba(0,0,0,${opacity})`);
  grad.addColorStop(0.65, `rgba(0,0,0,${opacity * 0.42})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.142;
  mesh.renderOrder = -1;
  return mesh;
}

export function createTabletopScene(
  container: HTMLElement,
  studioTheme: StudioTheme = 'walnut',
  cinematic = true,
  /** Distance from the centre at which table clutter may start. */
  clearRadius = 11,
  board = 'board',
): TabletopContext {
  const preset = STUDIO_PRESETS[studioTheme] ?? STUDIO_PRESETS.walnut;
  const width = Math.max(200, container.clientWidth);
  const height = Math.max(200, container.clientHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(preset.bg);
  scene.fog = new THREE.Fog(preset.fog, 24, 54);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
  camera.position.set(0, 9.5, 11.5);
  camera.zoom = 0.9; // leave a margin so board edges are not clipped
  camera.updateProjectionMatrix();

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = preset.exposure * 0.9; // richer, less washed-out colour

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  // Studio IBL reflections via PMREM + RoomEnvironment
  const mood = cinematic ? STUDY_MOODS[studioTheme] ?? STUDY_MOODS.walnut : null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = mood ? null : new RoomEnvironment();
  const envRT = mood ? createStudyEnvironment(pmrem, mood) : pmrem.fromScene(roomEnv!, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = mood ? 0.55 : preset.envIntensity;

  // Warm tabletop studio lighting
  const hemi = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(preset.keyColor, preset.keyIntensity);
  keyLight.position.set(8, 16, 9);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 40;
  const s = 13.5;
  keyLight.shadow.camera.left = -s;
  keyLight.shadow.camera.right = s;
  keyLight.shadow.camera.top = s;
  keyLight.shadow.camera.bottom = -s;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.radius = 2.5;
  scene.add(keyLight);

  // Overhead pendant lamp glow
  const pendant = new THREE.PointLight(preset.pendantColor, preset.pendantIntensity, 32, 1.35);
  pendant.position.set(0, 9.5, 0);
  scene.add(pendant);

  // Rim light for crisp high-poly silhouette separation
  const rimLight = new THREE.DirectionalLight(preset.rimColor, preset.rimIntensity);
  rimLight.position.set(-10, 9, -11);
  scene.add(rimLight);

  // PBR tabletop slab + brushed/emissive inlay ring
  const tableMat = mood && !mood.keepTable ? new THREE.MeshStandardMaterial() : preset.table(renderer).mat;
  const tableGeo = new THREE.CylinderGeometry(20, 20, 0.44, 72);
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.position.y = -0.37;
  table.receiveShadow = true;
  scene.add(table);

  // Outer carved torus inlay ring encircling the play zone
  const ringMat = new THREE.MeshStandardMaterial({
    color: preset.ringColor,
    metalness: preset.ringMetal,
    roughness: preset.ringRough,
    ...(preset.ringEmissive
      ? { emissive: preset.ringEmissive, emissiveIntensity: 0.9 }
      : {}),
  });
  const brassRing = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.06, 16, 112), ringMat);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = -0.145;
  scene.add(brassRing);

  let cinema: Cinema | null = null;
  let cover: HTMLDivElement | null = null;
  let disposed = false;
  if (mood) {
    scene.fog = null;
    brassRing.visible = false;

    // One lamp above and behind the board pools light on the play area; the
    // rest of the room falls away. Cool window fill keeps the shadows alive.
    hemi.intensity = 0.16;
    keyLight.visible = false;
    pendant.visible = false;
    const lamp = new THREE.SpotLight(preset.keyColor, 1500, 0, 0.62, 0.75, 2);
    lamp.position.set(-7.5, 17, -8.5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.camera.near = 6;
    lamp.shadow.camera.far = 40;
    lamp.shadow.bias = -0.0004;
    lamp.shadow.normalBias = 0.025;
    lamp.shadow.radius = 4;
    scene.add(lamp, lamp.target);
    rimLight.color.set(mood.window);
    rimLight.position.set(13, 6, -9);
    rimLight.intensity = 0.7;
    const fill = new THREE.DirectionalLight('#ffe2c0', 0.85);
    fill.position.set(4, 10, 12);
    scene.add(fill);

    const study = buildStudy(scene, mood, table, clearRadius);
    const polish = createPolisher(scene);
    cinema = createCinema(renderer, { exposure: 1.22, board });
    const film = cinema;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    cover = document.createElement('div');
    cover.className = 'gn-cover';
    cover.textContent = 'Setting the table…';
    container.appendChild(cover);

    // The first frames wait until every shader is built, then the room fades in.
    let ready: boolean | null = null;
    renderer.render = (sc: THREE.Object3D, cam: THREE.Camera) => {
      const moved = polish();
      if (ready === null) {
        ready = false;
        sc.updateMatrixWorld();
        const reveal = () => {
          if (ready || disposed) return;
          ready = true;
          requestAnimationFrame(() => requestAnimationFrame(() => {
            cover?.classList.add('gn-cover-off');
            window.setTimeout(() => cover?.remove(), 700);
          }));
        };
        film.prepare(sc as THREE.Scene, cam).then(reveal, reveal);
        window.setTimeout(reveal, 8000); // never leave the cover up
      }
      if (!ready) return;
      study.update(performance.now() / 1000);
      film.render(sc as THREE.Scene, cam as THREE.PerspectiveCamera, moved);
    };
  }

  const resizeListeners: Array<() => void> = [];
  const handleResize = () => {
    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    resizeListeners.forEach((fn) => fn());
  };

  const ro = new ResizeObserver(handleResize);
  ro.observe(container);

  const dispose = () => {
    ro.disconnect();
    scene.environment = null;
    envRT.dispose();
    cinema?.dispose();
    roomEnv?.dispose();
    disposed = true;
    cover?.remove();
    pmrem.dispose();
    const disposedTex = new Set<THREE.Texture>();
    const disposedMat = new Set<THREE.Material>();
    const disposedGeo = new Set<THREE.BufferGeometry>();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !disposedGeo.has(obj.geometry)) {
          disposedGeo.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m || disposedMat.has(m)) continue;
          disposedMat.add(m);
          for (const key of ['map', 'bumpMap', 'roughnessMap', 'normalMap', 'emissiveMap', 'metalnessMap'] as const) {
            const val = (m as unknown as Record<string, unknown>)[key];
            if (val instanceof THREE.Texture && !disposedTex.has(val)) {
              disposedTex.add(val);
              val.dispose();
            }
          }
          m.dispose();
        }
      }
    });
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    scene,
    camera,
    renderer,
    dispose,
    onResize: (cb) => resizeListeners.push(cb),
  };
}

export interface SparkleSystem {
  burst: (pos: THREE.Vector3, colorHex: string, count?: number) => void;
  update: (dt: number) => void;
}

export function createSparkleSystem(scene: THREE.Scene): SparkleSystem {
  const group = new THREE.Group();
  scene.add(group);
  const geo = new THREE.OctahedronGeometry(0.085, 0);

  interface Particle {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
  }
  const particles: Particle[] = [];

  const burst = (pos: THREE.Vector3, colorHex: string, count = 18) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      transparent: true,
      opacity: 1,
    });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.position.copy(pos);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.8;
      const vel = new THREE.Vector3(
        Math.cos(ang) * spd,
        2.2 + Math.random() * 3.0,
        Math.sin(ang) * spd,
      );
      const maxLife = 0.55 + Math.random() * 0.45;
      group.add(mesh);
      particles.push({ mesh, vel, life: 0, maxLife });
    }
    mat.dispose();
  };

  const update = (dt: number) => {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 8.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(0.35 + t * 0.85);
      (p.mesh.material as THREE.MeshStandardMaterial).opacity = t;
    }
  };

  return { burst, update };
}

export interface OrbitController {
  setPreset: (spec: CameraTargetSpec) => void;
  update: () => void;
  dispose: () => void;
}

export function attachOrbitController(
  canvas: HTMLCanvasElement,
  camera: THREE.PerspectiveCamera,
  initial: CameraTargetSpec,
  options: {
    minRadius?: number;
    maxRadius?: number;
    minPhi?: number;
    maxPhi?: number;
    onTap?: (ndcX: number, ndcY: number) => void;
    onHover?: (ndcX: number, ndcY: number) => void;
  } = {},
): OrbitController {
  const minRadius = options.minRadius ?? 4.5;
  const maxRadius = options.maxRadius ?? 22;
  const minPhi = options.minPhi ?? 0.12;
  const maxPhi = options.maxPhi ?? Math.PI / 2 - 0.12;

  let theta = initial.theta;
  let phi = initial.phi;
  let radius = initial.radius;
  const target = initial.target.clone();

  let goalTheta = theta;
  let goalPhi = phi;
  let goalRadius = radius;
  const goalTarget = target.clone();

  const pointers = new Map<number, { x: number; y: number }>();
  let downPos: { x: number; y: number } | null = null;
  let totalDragDist = 0;
  let lastPinchDist: number | null = null;

  const getNdc = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 2 - 1,
      y: -((clientY - rect.top) / rect.height) * 2 + 1,
    };
  };

  const onPointerDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downPos = { x: e.clientX, y: e.clientY };
      totalDragDist = 0;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      totalDragDist = 999;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (pointers.has(e.pointerId)) {
      const prev = pointers.get(e.pointerId)!;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 1) {
        totalDragDist += Math.hypot(dx, dy);
        goalTheta -= dx * 0.0065;
        goalPhi = Math.max(minPhi, Math.min(maxPhi, goalPhi - dy * 0.0055));
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinchDist !== null) {
          goalRadius = Math.max(
            minRadius,
            Math.min(maxRadius, goalRadius - (dist - lastPinchDist) * 0.03),
          );
        }
        lastPinchDist = dist;
      }
    } else if (options.onHover && e.pointerType === 'mouse') {
      const { x, y } = getNdc(e.clientX, e.clientY);
      options.onHover(x, y);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (pointers.size === 1 && downPos && totalDragDist < 12 && options.onTap) {
      const { x, y } = getNdc(e.clientX, e.clientY);
      options.onTap(x, y);
    }
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = null;
    if (pointers.size === 0) downPos = null;
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    goalRadius = Math.max(minRadius, Math.min(maxRadius, goalRadius + e.deltaY * 0.01));
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const applyCamera = () => {
    const sinPhi = Math.sin(phi);
    camera.position.set(
      target.x + radius * sinPhi * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * sinPhi * Math.cos(theta),
    );
    camera.lookAt(target);
  };
  applyCamera();

  return {
    setPreset(spec) {
      goalTheta = spec.theta;
      goalPhi = Math.max(minPhi, Math.min(maxPhi, spec.phi));
      goalRadius = Math.max(minRadius, Math.min(maxRadius, spec.radius));
      goalTarget.copy(spec.target);
    },
    update() {
      const ease = 0.14;
      theta += (goalTheta - theta) * ease;
      phi += (goalPhi - phi) * ease;
      radius += (goalRadius - radius) * ease;
      target.lerp(goalTarget, ease);
      applyCamera();
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}

export function createPipFaceTexture(
  value: number,
  bgHex = '#faf6f0',
  pipHex = '#1b1822',
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Soft ivory acrylic gradient
  const grad = ctx.createRadialGradient(size * 0.42, size * 0.38, 12, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, bgHex === '#faf6f0' ? '#e7ded0' : bgHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle beveled border
  ctx.strokeStyle = 'rgba(130, 118, 100, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  const lo = 66;
  const mid = 128;
  const hi = 190;
  const map: Record<number, Array<[number, number]>> = {
    1: [[mid, mid]],
    2: [[lo, lo], [hi, hi]],
    3: [[lo, lo], [mid, mid], [hi, hi]],
    4: [[lo, lo], [hi, lo], [lo, hi], [hi, hi]],
    5: [[lo, lo], [hi, lo], [mid, mid], [lo, hi], [hi, hi]],
    6: [[lo, lo], [hi, lo], [lo, mid], [hi, mid], [lo, hi], [hi, hi]],
  };

  for (const [x, y] of map[value] ?? map[1]) {
    // Concave pip rim highlight
    const rimGrad = ctx.createRadialGradient(x, y, 16, x, y, 25);
    rimGrad.addColorStop(0, value === 1 ? '#b91c1c' : pipHex);
    rimGrad.addColorStop(0.85, value === 1 ? '#dc2626' : '#312c3c');
    rimGrad.addColorStop(1, 'rgba(255,255,255,0.75)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    // Inner specular dot
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x - 6, y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function create3DDieMesh(size = 0.62): THREE.Group {
  const group = new THREE.Group();
  const radius = size * 0.14;
  const bodyGeo = new RoundedBoxGeometry(size, size, size, 4, radius);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#faf4e8',
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    sheen: 0.15,
    sheenColor: new THREE.Color('#fff7e6'),
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Recessed-feel glossy casino pips matching getDieEulerForValue()
  const pipRadius = size * 0.092;
  const pipDepth = size * 0.018;
  const pipGeo = new THREE.CylinderGeometry(pipRadius, pipRadius * 0.85, pipDepth, 20);
  const darkPipMat = new THREE.MeshPhysicalMaterial({
    color: '#1b1721',
    roughness: 0.15,
    metalness: 0.2,
    clearcoat: 0.9,
  });
  const redPipMat = new THREE.MeshPhysicalMaterial({
    color: '#b91c1c',
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.95,
  });

  const o = size * 0.255;
  const d = size / 2 - pipDepth * 0.2;
  const patterns: Record<number, Array<[number, number]>> = {
    1: [[0, 0]],
    2: [[-o, -o], [o, o]],
    3: [[-o, -o], [0, 0], [o, o]],
    4: [[-o, -o], [o, -o], [-o, o], [o, o]],
    5: [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]],
    6: [[-o, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [o, o]],
  };

  const addFace = (
    value: number,
    place: (u: number, v: number) => [number, number, number],
    rot: [number, number, number],
  ) => {
    const mat = value === 1 ? redPipMat : darkPipMat;
    for (const [u, v] of patterns[value]) {
      const pip = new THREE.Mesh(pipGeo, mat);
      const [px, py, pz] = place(u, v);
      pip.position.set(px, py, pz);
      pip.rotation.set(rot[0], rot[1], rot[2]);
      group.add(pip);
    }
  };

  addFace(1, (u, v) => [u, d, v], [0, 0, 0]);
  addFace(6, (u, v) => [u, -d, v], [Math.PI, 0, 0]);
  addFace(2, (u, v) => [u, v, d], [Math.PI / 2, 0, 0]);
  addFace(5, (u, v) => [u, v, -d], [-Math.PI / 2, 0, 0]);
  addFace(3, (u, v) => [d, v, u], [0, 0, -Math.PI / 2]);
  addFace(4, (u, v) => [-d, v, u], [0, 0, Math.PI / 2]);

  return group;
}

export function getDieEulerForValue(value: number): THREE.Euler {
  switch (value) {
    case 1:
      return new THREE.Euler(0, 0, 0);
    case 6:
      return new THREE.Euler(Math.PI, 0, 0);
    case 2:
      return new THREE.Euler(-Math.PI / 2, 0, 0);
    case 5:
      return new THREE.Euler(Math.PI / 2, 0, 0);
    case 3:
      return new THREE.Euler(0, 0, Math.PI / 2);
    case 4:
      return new THREE.Euler(0, 0, -Math.PI / 2);
    default:
      return new THREE.Euler(0, 0, 0);
  }
}

export function createNumberTileTexture(
  num: number,
  bgHex: string,
  textHex: string,
  badge?: 'ladder' | 'chute' | 'finish',
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  if (badge === 'finish') {
    const g = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size * 0.72);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.55, '#f59e0b');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, size - 12, size - 12);

    // Crown emblem
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(86, 78);
    ctx.lineTo(94, 46);
    ctx.lineTo(116, 64);
    ctx.lineTo(128, 40);
    ctx.lineTo(140, 64);
    ctx.lineTo(162, 46);
    ctx.lineTo(170, 78);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1c1106';
    ctx.font = '900 82px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('100', size / 2, 146);
    ctx.font = '900 32px sans-serif';
    ctx.fillText('FINISH', size / 2, 208);
  } else {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, bgHex);
    g.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(60, 42, 24, 0.2)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, size - 6, size - 6);

    ctx.fillStyle = textHex;
    ctx.font = '900 84px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), size / 2, badge ? 112 : 128);

    if (badge === 'ladder') {
      ctx.fillStyle = 'rgba(21,128,61,0.18)';
      ctx.fillRect(22, 178, size - 44, 52);
      ctx.fillStyle = '#14532d';
      ctx.font = '900 30px sans-serif';
      ctx.fillText('▲ CLIMB', size / 2, 205);
    } else if (badge === 'chute') {
      ctx.fillStyle = 'rgba(185,28,28,0.16)';
      ctx.fillRect(22, 178, size - 44, 52);
      ctx.fillStyle = '#7f1d1d';
      ctx.font = '900 30px sans-serif';
      ctx.fillText('▼ SLIDE', size / 2, 205);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTycoonTileTexture(
  shortName: string,
  colorBand?: string,
  subText?: string,
  isCorner = false,
  kind?: string,
  paper: [string, string] = isCorner ? ['#fbf6ea', '#e9dcc2'] : ['#fdf9ef', '#efe4cd'],
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Classic cream parchment card gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, paper[0]);
  grad.addColorStop(1, paper[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#2d251d';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  if (colorBand) {
    ctx.fillStyle = colorBand;
    ctx.fillRect(8, 8, size - 16, 58);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(8, 8, size - 16, 16);
    ctx.strokeStyle = '#2d251d';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, size - 16, 58);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Custom vector icons for non-street tiles
  if (kind === 'go') {
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 76px Georgia, serif';
    ctx.fillText('GO', 128, 96);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(46, 174);
    ctx.lineTo(176, 174);
    ctx.lineTo(176, 152);
    ctx.lineTo(214, 186);
    ctx.lineTo(176, 220);
    ctx.lineTo(176, 198);
    ctx.lineTo(46, 198);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = '800 22px sans-serif';
    ctx.fillText('COLLECT $200', 128, 144);
  } else if (kind === 'jail') {
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(58, 48, 140, 140);
    ctx.strokeStyle = '#1e1915';
    ctx.lineWidth = 8;
    ctx.strokeRect(58, 48, 140, 140);
    for (let x = 86; x <= 170; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 48);
      ctx.lineTo(x, 188);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e1915';
    ctx.font = '900 32px sans-serif';
    ctx.fillText('JAIL', 128, 220);
  } else if (kind === 'parking') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(128, 108, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#faf6f0';
    ctx.font = '900 54px Georgia, serif';
    ctx.fillText('P', 128, 112);
    ctx.fillStyle = '#1e1915';
    ctx.font = '900 28px sans-serif';
    ctx.fillText('FREE', 128, 40);
    ctx.fillText('PARKING', 128, 200);
  } else if (kind === 'gotojail') {
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(128, 110, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = '900 32px sans-serif';
    ctx.fillText('LOCK', 128, 112);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 28px sans-serif';
    ctx.fillText('GO TO JAIL', 128, 204);
  } else if (kind === 'chance') {
    ctx.fillStyle = '#ea580c';
    ctx.font = '900 132px Georgia, serif';
    ctx.fillText('?', 128, 116);
    ctx.fillStyle = '#1e1915';
    ctx.font = '800 30px sans-serif';
    ctx.fillText('CHANCE', 128, 206);
  } else if (kind === 'chest') {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(68, 72, 120, 82);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(68, 56, 120, 22);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(116, 98, 24, 28);
    ctx.fillStyle = '#1e1915';
    ctx.font = '800 28px sans-serif';
    ctx.fillText('CHEST', 128, 204);
  } else if (kind === 'railroad') {
    ctx.fillStyle = '#1e1915';
    ctx.fillRect(72, 92, 112, 46);
    ctx.fillRect(142, 60, 26, 36);
    ctx.fillRect(78, 66, 38, 26);
    for (const wx of [92, 128, 164]) {
      ctx.beginPath();
      ctx.arc(wx, 146, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '900 28px sans-serif';
    ctx.fillText(shortName, 128, 42);
    if (subText) {
      ctx.fillStyle = '#4f463e';
      ctx.font = '800 32px sans-serif';
      ctx.fillText(subText, 128, 210);
    }
  } else if (kind === 'utility') {
    const isElec = shortName.toLowerCase().includes('elec');
    ctx.fillStyle = isElec ? '#eab308' : '#0284c7';
    ctx.beginPath();
    ctx.arc(128, 110, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1915';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(isElec ? '⚡' : '💧', 128, 114);
    ctx.font = '900 28px sans-serif';
    ctx.fillText(shortName, 128, 42);
    if (subText) {
      ctx.fillStyle = '#4f463e';
      ctx.font = '800 32px sans-serif';
      ctx.fillText(subText, 128, 210);
    }
  } else if (kind === 'tax') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(128, 70);
    ctx.lineTo(170, 112);
    ctx.lineTo(128, 154);
    ctx.lineTo(86, 112);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e1915';
    ctx.font = '900 30px sans-serif';
    ctx.fillText(shortName, 128, 204);
  } else {
    ctx.fillStyle = '#1e1915';
    const fontSz = shortName.length >= 10 ? 30 : 36;
    ctx.font = `900 ${fontSz}px sans-serif`;
    ctx.fillText(shortName, 128, colorBand ? 128 : 114);

    if (subText) {
      ctx.fillStyle = '#4b4036';
      ctx.font = '800 34px sans-serif';
      ctx.fillText(subText, 128, 208);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChitTexture(num: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createRadialGradient(size * 0.4, size * 0.35, 16, size / 2, size / 2, size * 0.55);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(1, '#dfd0b4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(120, 92, 56, 0.5)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 112, 0, Math.PI * 2);
  ctx.stroke();

  const isHot = num === 6 || num === 8;
  ctx.fillStyle = isHot ? '#dc2626' : '#1f1b24';
  ctx.font = '900 108px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), size / 2, 116);

  const pips = 6 - Math.abs(7 - num);
  const startX = size / 2 - ((pips - 1) * 26) / 2;
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * 26, 198, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
