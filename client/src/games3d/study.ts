/**
 * The room the games are played in: an old study at night. It supplies the
 * out-of-focus backdrop, the reflections (as an environment map), the pooled
 * lamp light, a planked table and the clutter around the board.
 */
import * as THREE from 'three';
import { NOISE_GLSL } from './polish';

export interface StudyMood {
  /** Lamp and fire colour, window colour, wall colour. */
  lamp: string;
  window: string;
  wall: string;
  wood: [string, string];
  /** Table finish when it is not timber. */
  keepTable?: boolean;
}

export const STUDY_MOODS: Record<'walnut' | 'noir' | 'marble' | 'cyber' | 'coastal' | 'volcanic', StudyMood> = {
  walnut: { lamp: '#ffb466', window: '#6d8fc4', wall: '#3a2418', wood: ['#6a3f22', '#2c170b'] },
  noir: { lamp: '#ffd08a', window: '#7f95b8', wall: '#1c1d24', wood: ['#2f2520', '#0f0b09'] },
  marble: { lamp: '#ffd9ad', window: '#a9c8ea', wall: '#4a4640', wood: ['#8b6a4a', '#46301e'] },
  cyber: { lamp: '#ff4fa8', window: '#28c8ff', wall: '#14162c', wood: ['#1b2338', '#070a14'], keepTable: true },
  coastal: { lamp: '#ffc27a', window: '#8fc3e8', wall: '#3b3a38', wood: ['#94683f', '#4a2f1a'] },
  volcanic: { lamp: '#ff8a3d', window: '#54688f', wall: '#2a1613', wood: ['#3f2419', '#160b07'] },
};

const hdr = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

/** Bookshelves, a tall window and wainscot, painted for a lens that is not focused on them. */
function paintBackdrop(mood: StudyMood): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  let seed = 41;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const wall = new THREE.Color(mood.wall);
  const css = (col: THREE.Color, k = 1) => `#${col.clone().multiplyScalar(k).getHexString()}`;

  ctx.fillStyle = css(wall);
  ctx.fillRect(0, 0, W, H);
  const horizon = H * 0.56;

  for (let bay = 0; bay < 8; bay++) {
    const x0 = (bay * W) / 8;
    const w = W / 8;
    if (bay % 4 === 1) {
      // Window with dusk outside
      const g = ctx.createLinearGradient(0, H * 0.14, 0, horizon);
      g.addColorStop(0, css(new THREE.Color(mood.window), 0.5));
      g.addColorStop(1, css(new THREE.Color(mood.window), 1.25));
      ctx.fillStyle = g;
      ctx.fillRect(x0 + 34, H * 0.14, w - 68, horizon - H * 0.14);
      ctx.fillStyle = css(wall, 0.4);
      for (let i = 1; i < 3; i++) ctx.fillRect(x0 + 34 + (i * (w - 68)) / 3 - 4, H * 0.14, 8, horizon - H * 0.14);
      for (let i = 1; i < 4; i++) ctx.fillRect(x0 + 34, H * 0.14 + i * 105, w - 68, 8);
      ctx.fillStyle = css(new THREE.Color('#7a2f24'), 0.7); // curtains
      ctx.fillRect(x0 - 4, H * 0.08, 48, horizon - H * 0.04);
      ctx.fillRect(x0 + w - 44, H * 0.08, 48, horizon - H * 0.04);
      continue;
    }
    // Shelves of books
    ctx.fillStyle = css(wall, 0.45);
    ctx.fillRect(x0 + 6, H * 0.06, w - 12, horizon - H * 0.05);
    for (let s = 0; s < 6; s++) {
      const base = H * 0.06 + (s + 1) * ((horizon - H * 0.05) / 6);
      let x = x0 + 12;
      while (x < x0 + w - 22) {
        const bw = 6 + rnd() * 13;
        const bh = 38 + rnd() * 34;
        ctx.fillStyle = `hsl(${[8, 24, 38, 150, 210, 350][Math.floor(rnd() * 6)]}, ${25 + rnd() * 35}%, ${12 + rnd() * 22}%)`;
        if (rnd() > 0.1) ctx.fillRect(x, base - bh, bw, bh);
        x += bw + 1;
      }
      ctx.fillStyle = css(wall, 1.5);
      ctx.fillRect(x0 + 6, base, w - 12, 7);
    }
  }
  // Pools of lamp light on the wall
  ctx.globalCompositeOperation = 'lighter';
  const lamp = new THREE.Color(mood.lamp);
  for (const [bx, r, a] of [[0.06, 330, 0.55], [0.36, 260, 0.38], [0.57, 340, 0.55], [0.87, 250, 0.4]]) {
    const g = ctx.createRadialGradient(bx * W, horizon - 110, 10, bx * W, horizon - 110, r);
    const rgb = `${Math.round(lamp.r * 255)},${Math.round(lamp.g * 255)},${Math.round(lamp.b * 255)}`;
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  // Dark floor
  const f = ctx.createLinearGradient(0, horizon, 0, H);
  f.addColorStop(0, css(wall, 0.42));
  f.addColorStop(1, css(wall, 0.12));
  ctx.fillStyle = f;
  ctx.fillRect(0, horizon + 8, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Light cards for reflections: a cool window, a warm softbox and small lamps. */
export function createStudyEnvironment(pmrem: THREE.PMREMGenerator, mood: StudyMood): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const card = (color: THREE.Color, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 24, 16),
      new THREE.MeshBasicMaterial({ color: hdr(mood.wall, 0.75), side: THREE.BackSide }),
    ),
  );
  card(hdr(mood.window, 5), 7, 9, -15, 8, -13);
  card(hdr(mood.window, 2.2), 5, 8, 17, 7, 12);
  card(hdr(mood.lamp, 9), 6, 3, 3, 15, -5);
  card(hdr(mood.lamp, 14), 1.6, 2.2, 14, 5, -10);
  card(hdr(mood.lamp, 10), 2, 2, -13, 4, 11);
  card(hdr(mood.wood[0], 0.5), 60, 60, 0, -9, 0);
  const rt = pmrem.fromScene(room, 0.02);
  room.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return rt;
}

/** Varnished planks drawn in world space: no tiling, per-board tone, knots and worn seams. */
function createTableMaterial(mood: StudyMood): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.32,
  });
  mat.userData.weathered = true;
  const uniforms = { uLight: { value: new THREE.Color(mood.wood[0]) }, uDark: { value: new THREE.Color(mood.wood[1]) } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform vec3 uLight, uDark;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float pz = vW.z / 2.7 + 0.5;
        float id = floor(pz);
        float edge = min(fract(pz), 1.0 - fract(pz)) * 2.7;
        vec3 gp = vec3(vW.x * 0.32 + id * 17.3, vW.y, vW.z * 1.5 + id * 5.1);
        float warp = gnFbm(gp * vec3(0.7, 1.0, 1.0)) * 2.6;
        float ring = 0.5 + 0.5 * sin((gp.z * 3.1 + warp * 3.4) * 3.0);
        float fibre = gnNoise(vec3(vW.x * 2.4 + id * 9.0, vW.y, vW.z * 85.0));
        float pore = smoothstep(0.66, 0.86, gnNoise(vec3(vW.x * 5.0, id, vW.z * 120.0)));
        float tone = gnHash(vec3(id, 3.0, 7.0));
        float seam = smoothstep(0.045, 0.006, edge);
        float wear = smoothstep(0.5, 0.72, gnFbm(vW * 0.55 + 4.0));
        diffuseColor.rgb = mix(uDark, uLight, clamp(ring * 0.42 + fibre * 0.4 + tone * 0.34 - 0.06, 0.0, 1.0));
        diffuseColor.rgb *= (1.0 - 0.45 * pore) * (1.0 - 0.86 * seam);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLight * 1.12, wear * 0.16);
        float gnRough = 0.22 * wear + 0.16 * pore + 0.4 * seam + 0.1 * (fibre - 0.5);
        float gnHeight = (fibre * 0.003 - pore * 0.004) * gnFade(vW, 100.0) - seam * 0.03 * gnFade(vW, 22.0) + ring * 0.002;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gnRough, 0.12, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = gnBump(-vViewPosition, normal, gnHeight);')
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\nclearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.5));');
  };
  mat.customProgramCacheKey = () => 'gn-table';
  return mat;
}

const lathe = (pts: Array<[number, number]>, seg = 40) =>
  new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** Candles, books, a mug, coins: things left on the table, beyond the board. */
function addClutter(scene: THREE.Scene, mood: StudyMood, ring: number): THREE.PointLight[] {
  const mat = (color: string, roughness: number, metalness = 0, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });
  const brass = mat('#b98a45', 0.26, 0.95);
  const wax = mat('#f0dfc0', 0.55, 0, { sheen: 0.6, sheenColor: new THREE.Color('#ffcf8f') });
  const leather = ['#5b2018', '#1f3a34', '#2a2f4d', '#6b4a22'].map((c) => mat(c, 0.55, 0, { clearcoat: 0.2 }));
  const pages = mat('#d9c7a0', 0.9);
  const flame = new THREE.MeshBasicMaterial({ color: hdr('#ffb45a', 9) });
  const lights: THREE.PointLight[] = [];
  const TOP = -0.15;

  const put = (build: (g: THREE.Group) => void, angle: number, radius: number, turn = 0) => {
    const g = new THREE.Group();
    build(g);
    g.position.set(Math.sin(angle) * radius, TOP, Math.cos(angle) * radius);
    g.rotation.y = turn;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = o.material !== flame;
    });
    scene.add(g);
  };
  const add = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };

  const candle = (h: number) => (g: THREE.Group) => {
    add(g, lathe([[0, 0], [0.85, 0], [0.9, 0.06], [0.82, 0.13], [0.3, 0.17], [0.2, 0.34], [0.26, 0.42], [0.46, 0.5], [0.48, 0.58], [0.33, 0.6], [0, 0.6]]), brass);
    add(g, lathe([[0, 0], [0.3, 0], [0.31, h * 0.4], [0.29, h - 0.05], [0.25, h], [0.12, h - 0.06], [0, h - 0.07]], 28), wax, 0, 0.58, 0);
    const f = add(g, new THREE.SphereGeometry(0.085, 14, 12), flame, 0, 0.58 + h + 0.16, 0);
    f.scale.set(0.8, 2.1, 0.8);
    const light = new THREE.PointLight(mood.lamp, 16, 15, 1.9);
    light.position.set(0, 0.58 + h + 0.35, 0);
    g.add(light);
    lights.push(light);
  };
  const books = (g: THREE.Group) => {
    let y = 0;
    [[3.3, 0.55, 2.3, 0], [3.0, 0.42, 2.1, 0.2], [2.6, 0.5, 1.9, -0.14]].forEach(([w, h, d, r], i) => {
      const b = new THREE.Group();
      add(b, new THREE.BoxGeometry(w, h * 0.16, d), leather[i], 0, h * 0.08);
      add(b, new THREE.BoxGeometry(w, h * 0.16, d), leather[i], 0, h * 0.92);
      add(b, new THREE.BoxGeometry(w * 0.94, h * 0.7, d * 0.94), pages, 0.05, h * 0.5);
      add(b, new THREE.CylinderGeometry(h * 0.5, h * 0.5, d, 20, 1, false, Math.PI, Math.PI), leather[i], -w / 2 + 0.03, h * 0.5).rotation.x = Math.PI / 2;
      b.position.y = y;
      b.rotation.y = r;
      g.add(b);
      y += h;
    });
  };
  const mug = (g: THREE.Group) => {
    const glaze = mat('#2f4a50', 0.22, 0, { clearcoat: 0.9 });
    add(g, lathe([[0, 0], [0.55, 0], [0.64, 0.1], [0.66, 1.1], [0.62, 1.18], [0.56, 1.1], [0.55, 0.85]]), glaze);
    add(g, new THREE.CircleGeometry(0.56, 32), mat('#2a1208', 0.08, 0, { clearcoat: 1 }), 0, 0.88).rotation.x = -Math.PI / 2;
    add(g, new THREE.TorusGeometry(0.36, 0.09, 12, 28), glaze, 0.75, 0.6);
  };
  const coins = (g: THREE.Group) => {
    const coin = lathe([[0, 0], [0.32, 0], [0.34, 0.02], [0.34, 0.06], [0.32, 0.08], [0.27, 0.065], [0, 0.065]], 32);
    for (let i = 0; i < 9; i++) {
      const stacked = i < 5;
      const m = add(g, coin, brass, stacked ? Math.sin(i * 7) * 0.04 : Math.cos(i * 2.2) * 0.95, stacked ? i * 0.082 : 0, stacked ? 0 : Math.sin(i * 2.2) * 0.8);
      m.rotation.y = i;
    }
  };
  const lampStand = (g: THREE.Group) => {
    add(g, lathe([[0, 0], [1, 0], [1.05, 0.1], [0.7, 0.22], [0.14, 0.4], [0.1, 1.4], [0.2, 1.55], [0.1, 1.7], [0.09, 3.1], [0, 3.1]]), brass);
    add(g, lathe([[1.35, 2.6], [0.75, 3.7], [0.2, 3.85]]), new THREE.MeshBasicMaterial({ color: hdr(mood.lamp, 1.7), side: THREE.DoubleSide }));
    const light = new THREE.PointLight(mood.lamp, 34, 20, 1.8);
    light.position.y = 2.5;
    g.add(light);
    lights.push(light);
  };

  // Heaviest pieces sit across the table from player one.
  put(lampStand, Math.PI + 0.82, ring + 1.3);
  put(books, Math.PI + 0.42, ring + 0.9, 0.35);
  put(candle(1.5), Math.PI - 0.62, ring + 0.2);
  put(candle(0.95), Math.PI - 0.78, ring + 1.2);
  put(mug, Math.PI / 2 + 0.55, ring + 0.6, 0.8);
  put(coins, -Math.PI / 2 - 0.25, ring + 0.2);
  return lights;
}

export interface Study {
  update: (time: number) => void;
}

export function buildStudy(
  scene: THREE.Scene,
  mood: StudyMood,
  table: THREE.Mesh,
  ring: number,
): Study {
  const backdrop = new THREE.Mesh(
    new THREE.SphereGeometry(58, 48, 32),
    new THREE.MeshBasicMaterial({ map: paintBackdrop(mood), side: THREE.BackSide, color: hdr('#ffffff', 0.55) }),
  );
  backdrop.position.y = 4;
  backdrop.userData.raw = true;
  scene.add(backdrop);

  // Lamps and fairy lights far behind focus: these become the bokeh discs.
  const glow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: hdr(mood.lamp, 7) }), 64);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + Math.sin(i * 12.9) * 0.05;
    const s = 0.6 + (Math.sin(i * 78.2) * 0.5 + 0.5) * 0.8;
    m.makeScale(s, s, s).setPosition(Math.sin(a) * 50, 2 + Math.abs(Math.sin(i * 0.49)) * 8 + Math.sin(i * 5.1), Math.cos(a) * 50);
    glow.setMatrixAt(i, m);
  }
  scene.add(glow);

  // A thick round table with a moulded lip instead of a floating disc
  if (!mood.keepTable) table.material = createTableMaterial(mood);
  table.geometry.dispose();
  const R = 21;
  table.geometry = lathe([[0, -1.3], [R - 1.2, -1.3], [R - 0.5, -1.05], [R - 0.25, -0.75], [R, -0.5], [R + 0.04, -0.2], [R - 0.08, -0.05], [R - 0.3, 0], [0, 0]], 96);
  table.position.y = -0.15;

  const lights = addClutter(scene, mood, ring);
  const base = lights.map((l) => l.intensity);
  return {
    update(t) {
      lights.forEach((l, i) => {
        l.intensity = base[i] * (0.93 + 0.05 * Math.sin(t * 7.3 + i * 2) + 0.04 * Math.sin(t * 13.1 + i * 5));
      });
    },
  };
}
