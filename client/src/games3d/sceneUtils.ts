import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type CameraPreset = 'classic' | 'top' | 'p1' | 'p2';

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

export function createTabletopScene(container: HTMLElement): TabletopContext {
  const width = Math.max(200, container.clientWidth);
  const height = Math.max(200, container.clientHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#110e16');
  scene.fog = new THREE.Fog('#110e16', 24, 52);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
  camera.position.set(0, 9.5, 11.5);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  // Studio IBL reflections via PMREM + RoomEnvironment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;

  // Warm tabletop studio lighting
  const hemi = new THREE.HemisphereLight('#fff4e0', '#2b2438', 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff1d6', 1.75);
  keyLight.position.set(8, 16, 9);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 40;
  const s = 13;
  keyLight.shadow.camera.left = -s;
  keyLight.shadow.camera.right = s;
  keyLight.shadow.camera.top = s;
  keyLight.shadow.camera.bottom = -s;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.radius = 2.5;
  scene.add(keyLight);

  // Warm overhead pendant lamp glow
  const pendant = new THREE.PointLight('#ffd79a', 18, 30, 1.35);
  pendant.position.set(0, 9.5, 0);
  scene.add(pendant);

  // Cool dusk rim light for silhouette separation
  const rimLight = new THREE.DirectionalLight('#8ab4f8', 0.65);
  rimLight.position.set(-10, 9, -11);
  scene.add(rimLight);

  // Rich planked walnut tabletop + brushed brass rim
  const woodTex = createWoodTexture('#3b251b', '#1e120c', 512);
  woodTex.repeat.set(5, 5);
  applyCrispTexture(woodTex, renderer);

  const tableGeo = new THREE.CylinderGeometry(20, 20, 0.44, 64);
  const tableMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.58,
    metalness: 0.1,
  });
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.position.y = -0.37;
  table.receiveShadow = true;
  scene.add(table);

  // Subtle brass inlay ring encircling the play zone
  const brassRing = new THREE.Mesh(
    new THREE.TorusGeometry(13.2, 0.055, 12, 96),
    new THREE.MeshStandardMaterial({
      color: '#d4a351',
      metalness: 0.85,
      roughness: 0.25,
    }),
  );
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = -0.145;
  scene.add(brassRing);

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
    roomEnv.dispose();
    pmrem.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && 'map' in m && m.map instanceof THREE.Texture) m.map.dispose();
          m?.dispose();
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

export function create3DDieMesh(size = 0.62): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size, size, size);
  const faceValues = [3, 4, 1, 6, 2, 5];
  const materials = faceValues.map(
    (v) =>
      new THREE.MeshPhysicalMaterial({
        map: createPipFaceTexture(v),
        roughness: 0.2,
        metalness: 0.04,
        clearcoat: 0.8,
        clearcoatRoughness: 0.14,
      }),
  );
  const mesh = new THREE.Mesh(geo, materials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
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
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Classic cream parchment card gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, isCorner ? '#fbf6ea' : '#fdf9ef');
  grad.addColorStop(1, isCorner ? '#e9dcc2' : '#efe4cd');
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
