import * as THREE from 'three';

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

export function createWoodTexture(baseHex = '#3a261a', grainHex = '#281810', size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 65; i++) {
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.beginPath();
    const y0 = (i / 65) * size;
    ctx.moveTo(0, y0);
    for (let x = 0; x <= size; x += 24) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.04 + i) * 3.5);
    }
    ctx.stroke();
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
  scene.background = new THREE.Color('#131018');
  scene.fog = new THREE.Fog('#131018', 22, 48);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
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
  renderer.toneMappingExposure = 1.12;

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  // Warm tabletop studio lighting
  const hemi = new THREE.HemisphereLight('#fff4e0', '#2b2438', 0.9);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff2dc', 1.6);
  keyLight.position.set(8, 15, 9);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  const s = 12;
  keyLight.shadow.camera.left = -s;
  keyLight.shadow.camera.right = s;
  keyLight.shadow.camera.top = s;
  keyLight.shadow.camera.bottom = -s;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#93c5fd', 0.55);
  rimLight.position.set(-9, 8, -10);
  scene.add(rimLight);

  // Large procedural walnut tabletop underneath
  const woodTex = createWoodTexture('#33221a', '#1e120d');
  woodTex.repeat.set(6, 6);
  const tableGeo = new THREE.CylinderGeometry(20, 20, 0.4, 48);
  const tableMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.position.y = -0.35;
  table.receiveShadow = true;
  scene.add(table);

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
      totalDragDist = 999; // prevent tap on pinch release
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

export function createPipFaceTexture(value: number, bgHex = '#faf6f0', pipHex = '#1e1b26'): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#d6cfc2';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const lo = 34;
  const mid = 64;
  const hi = 94;
  const map: Record<number, Array<[number, number]>> = {
    1: [[mid, mid]],
    2: [[lo, lo], [hi, hi]],
    3: [[lo, lo], [mid, mid], [hi, hi]],
    4: [[lo, lo], [hi, lo], [lo, hi], [hi, hi]],
    5: [[lo, lo], [hi, lo], [mid, mid], [lo, hi], [hi, hi]],
    6: [[lo, lo], [hi, lo], [lo, mid], [hi, mid], [lo, hi], [hi, hi]],
  };

  ctx.fillStyle = value === 1 ? '#dc2626' : pipHex;
  for (const [x, y] of map[value] ?? map[1]) {
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * BoxGeometry material order: [+X, -X, +Y, -Y, +Z, -Z]
 * Map faces to: +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5 (opposite faces sum to 7)
 */
export function create3DDieMesh(size = 0.62): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size, size, size);
  const faceValues = [3, 4, 1, 6, 2, 5];
  const materials = faceValues.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: createPipFaceTexture(v),
        roughness: 0.35,
        metalness: 0.05,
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
      return new THREE.Euler(0, 0, 0); // +Y up
    case 6:
      return new THREE.Euler(Math.PI, 0, 0); // -Y up
    case 2:
      return new THREE.Euler(-Math.PI / 2, 0, 0); // +Z up
    case 5:
      return new THREE.Euler(Math.PI / 2, 0, 0); // -Z up
    case 3:
      return new THREE.Euler(0, 0, Math.PI / 2); // +X up
    case 4:
      return new THREE.Euler(0, 0, -Math.PI / 2); // -X up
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
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  if (badge === 'finish') {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1a1208';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('100', size / 2, size / 2 - 8);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('FINISH', size / 2, size / 2 + 28);
  } else {
    ctx.fillStyle = textHex;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), size / 2, size / 2);

    if (badge === 'ladder') {
      ctx.fillStyle = '#15803d';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('▲ UP', size / 2, size - 20);
    } else if (badge === 'chute') {
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('▼ SLIDE', size / 2, size - 20);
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
): THREE.CanvasTexture {
  const size = 160;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = isCorner ? '#f5eedc' : '#f8f3e6';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#332920';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  if (colorBand) {
    ctx.fillStyle = colorBand;
    ctx.fillRect(4, 4, size - 8, 34);
  }

  ctx.fillStyle = '#1e1915';
  ctx.font = isCorner ? 'bold 28px sans-serif' : 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortName, size / 2, colorBand ? size / 2 + 6 : size / 2 - (subText ? 10 : 0));

  if (subText) {
    ctx.fillStyle = '#4f463e';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(subText, size / 2, size - 26);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChitTexture(num: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f5ecd8';
  ctx.fillRect(0, 0, size, size);

  const isHot = num === 6 || num === 8;
  ctx.fillStyle = isHot ? '#dc2626' : '#1f1b24';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), size / 2, size / 2 - 6);

  // Probability dots
  const pips = 6 - Math.abs(7 - num);
  const startX = size / 2 - ((pips - 1) * 14) / 2;
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * 14, size - 26, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
