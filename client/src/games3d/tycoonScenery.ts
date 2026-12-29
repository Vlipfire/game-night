import * as THREE from 'three';
import type { TycoonTheme } from './gameThemes';

/** Printed artwork under the title, in the two quarters the card decks leave free. */
export function paintCenterScene(ctx: CanvasRenderingContext2D, size: number, theme: TycoonTheme) {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  if (theme === 'beach') {
    for (const [r, color] of [[520, '#9ee3e8'], [450, '#52c7d6'], [360, '#1f9fc0'], [250, '#12769f']] as const) {
      dot(0, size, r, color);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 7;
    for (const r of [515, 446, 356]) {
      ctx.beginPath();
      for (let a = 0; a <= 90; a += 2) {
        const rr = r + Math.sin(a * 0.45) * 9;
        const x = Math.cos((a * Math.PI) / 180) * rr;
        const y = size - Math.sin((a * Math.PI) / 180) * rr;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    dot(820, 200, 92, 'rgba(255,196,61,0.9)');
    for (let i = 0; i < 700; i++) dot(rnd() * size, rnd() * size, 1.6, 'rgba(150,105,45,0.28)');
  } else if (theme === 'ski') {
    ctx.strokeStyle = 'rgba(70,120,170,0.35)';
    ctx.lineWidth = 6;
    for (const dx of [0, 26]) {
      ctx.beginPath();
      ctx.moveTo(760 + dx, 340);
      ctx.bezierCurveTo(560 + dx, 420, 980 + dx, 560, 700 + dx, 640);
      ctx.stroke();
    }
  } else if (theme === 'dogs') {
    ctx.strokeStyle = '#e6c58c';
    ctx.lineWidth = 80;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(90, 930);
    ctx.bezierCurveTo(330, 640, 690, 380, 930, 100);
    ctx.stroke();
    ctx.fillStyle = '#5bb8e0';
    ctx.beginPath();
    ctx.ellipse(800, 260, 120, 76, -0.4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 14; i++) {
      const x = 110 + i * 31 + (i % 2) * 70;
      const y = 800 - i * 22 + (i % 2) * 74;
      const c = 'rgba(74,47,27,0.55)';
      dot(x, y, 15, c);
      for (const [ox, oy] of [[-18, -17], [-6, -27], [9, -27], [20, -16]]) dot(x + ox, y + oy, 6.5, c);
    }
  } else if (theme === 'space') {
    for (let i = 0; i < 420; i++) dot(rnd() * size, rnd() * size, rnd() < 0.05 ? 3.5 : 1.4, 'rgba(255,255,255,0.8)');
    const planet = (x: number, y: number, r: number, a: string, b: string, ring = false) => {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (ring) {
        ctx.strokeStyle = 'rgba(255,214,150,0.85)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.75, r * 0.45, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    planet(790, 230, 88, '#ffd9a0', '#a85f24', true);
    planet(230, 820, 120, '#7fd8ff', '#173a8c');
    planet(400, 910, 38, '#f1f1f1', '#6b6b80');
    planet(920, 420, 30, '#ff9b7a', '#8c2a1a');
  }
  ctx.restore();
}

/** Small 3D set dressing in the two free quarters of the board. */
export function addThemeScenery(scene: THREE.Scene, theme: TycoonTheme) {
  const mat = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const TOP = 0.2;
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const cyl = (top: number, bottom: number, h: number, seg = 16) => new THREE.CylinderGeometry(top, bottom, h, seg);
  const ball = (r: number) => new THREE.SphereGeometry(r, 18, 14);
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const place = (build: (g: THREE.Group) => void, x: number, z: number, s = 1) => {
    const g = new THREE.Group();
    build(g);
    g.position.set(x, TOP, z);
    g.scale.setScalar(s);
    scene.add(g);
  };

  const palm = (g: THREE.Group) => {
    for (let i = 0; i < 5; i++) add(g, cyl(0.07, 0.09, 0.24, 8), mat('#8b5a2b', 0.9), i * i * 0.012, 0.12 + i * 0.22, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = add(g, new THREE.ConeGeometry(0.11, 0.7, 4), mat('#2e9e4f'), 0.19 + Math.cos(a) * 0.3, 1.16, Math.sin(a) * 0.3);
      leaf.rotation.set(Math.sin(a) * 1.75, 0, -Math.cos(a) * 1.75);
      leaf.scale.z = 0.35;
    }
    for (const dx of [0.12, 0.27]) add(g, ball(0.075), mat('#6b3f1d'), dx, 1.08, 0.05);
  };
  const umbrella = (g: THREE.Group) => {
    add(g, cyl(0.022, 0.022, 0.85, 8), mat('#d9d9d9', 0.3, { metalness: 0.7 }), 0, 0.42, 0);
    for (let i = 0; i < 8; i++) {
      const wedge = new THREE.ConeGeometry(0.55, 0.26, 4, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4);
      add(g, wedge, mat(i % 2 ? '#fff7ea' : '#f2673c', 0.5, { side: THREE.DoubleSide }), 0, 0.88, 0);
    }
    add(g, box(0.34, 0.03, 0.66), mat('#22b8cf'), 0.45, 0.02, 0.2);
  };
  const beachBall = (g: THREE.Group) => {
    ['#ef4444', '#ffffff', '#3b82f6', '#ffffff', '#facc15', '#ffffff'].forEach((c, i) =>
      add(g, new THREE.SphereGeometry(0.2, 8, 14, (i / 6) * Math.PI * 2, Math.PI / 3), mat(c, 0.35), 0, 0.2, 0),
    );
  };
  const pine = (g: THREE.Group) => {
    add(g, cyl(0.06, 0.08, 0.2, 8), mat('#6b4423', 0.9), 0, 0.1, 0);
    for (let i = 0; i < 3; i++) {
      add(g, new THREE.ConeGeometry(0.34 - i * 0.08, 0.38, 12), mat('#24603f', 0.8), 0, 0.34 + i * 0.22, 0);
      add(g, new THREE.ConeGeometry(0.16 - i * 0.04, 0.14, 12), mat('#f8fbff', 0.7), 0, 0.47 + i * 0.22, 0);
    }
  };
  const snowman = (g: THREE.Group) => {
    const snow = mat('#fbfdff', 0.85);
    add(g, ball(0.25), snow, 0, 0.22, 0);
    add(g, ball(0.18), snow, 0, 0.55, 0);
    add(g, ball(0.13), snow, 0, 0.8, 0);
    add(g, new THREE.ConeGeometry(0.03, 0.16, 8), mat('#f97316'), 0, 0.8, 0.19).rotation.x = Math.PI / 2;
    add(g, cyl(0.1, 0.1, 0.14), mat('#1f2937'), 0, 0.98, 0);
    add(g, new THREE.TorusGeometry(0.13, 0.035, 8, 20), mat('#c0392b'), 0, 0.69, 0).rotation.x = Math.PI / 2;
  };
  const chalet = (g: THREE.Group) => {
    add(g, box(0.7, 0.4, 0.5), mat('#8a5a33', 0.85), 0, 0.2, 0);
    add(g, new THREE.ConeGeometry(0.58, 0.4, 4), mat('#f4f9ff', 0.7), 0, 0.6, 0).rotation.y = Math.PI / 4;
    for (const x of [-0.18, 0.18]) {
      add(g, box(0.13, 0.13, 0.02), mat('#ffd36b', 0.4, { emissive: '#e8a020', emissiveIntensity: 0.8 }), x, 0.23, 0.26);
    }
  };
  const doghouse = (g: THREE.Group) => {
    add(g, box(0.62, 0.42, 0.56), mat('#d9a066', 0.8), 0, 0.21, 0);
    add(g, new THREE.ConeGeometry(0.54, 0.34, 4), mat('#b23a2e', 0.6), 0, 0.59, 0).rotation.y = Math.PI / 4;
    add(g, cyl(0.14, 0.14, 0.02, 20), mat('#2b1a10'), 0, 0.17, 0.29).rotation.x = Math.PI / 2;
  };
  const bone = (g: THREE.Group) => {
    const m = mat('#fdf6e3', 0.5);
    add(g, cyl(0.07, 0.07, 0.55), m, 0, 0.09, 0).rotation.z = Math.PI / 2;
    for (const x of [-0.29, 0.29]) for (const z of [-0.08, 0.08]) add(g, ball(0.1), m, x, 0.09, z);
  };
  const hydrant = (g: THREE.Group) => {
    const red = mat('#d62828', 0.35, { metalness: 0.3 });
    add(g, cyl(0.15, 0.17, 0.42), red, 0, 0.21, 0);
    add(g, ball(0.16), red, 0, 0.43, 0).scale.y = 0.7;
    add(g, cyl(0.07, 0.07, 0.46), red, 0, 0.27, 0).rotation.z = Math.PI / 2;
    add(g, cyl(0.04, 0.04, 0.12), red, 0, 0.57, 0);
  };
  const rocket = (g: THREE.Group) => {
    const hull = mat('#eef1fb', 0.25, { metalness: 0.5 });
    const fin = mat('#e5484d', 0.4);
    add(g, cyl(0.17, 0.19, 0.7), hull, 0, 0.6, 0);
    add(g, new THREE.ConeGeometry(0.17, 0.34, 16), fin, 0, 1.12, 0);
    add(g, ball(0.075), mat('#38bdf8', 0.1, { emissive: '#1d6fa5', emissiveIntensity: 0.7 }), 0, 0.74, 0.15);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      add(g, box(0.05, 0.34, 0.2), fin, Math.sin(a) * 0.23, 0.3, Math.cos(a) * 0.23).rotation.y = a;
    }
    const flame = mat('#ffb347', 0.4, { emissive: '#ff7a00', emissiveIntensity: 1.4 });
    add(g, new THREE.ConeGeometry(0.13, 0.28, 12), flame, 0, 0.14, 0).rotation.x = Math.PI;
  };
  const saucer = (g: THREE.Group) => {
    add(g, ball(0.42), mat('#8f96b8', 0.2, { metalness: 0.85 }), 0, 0.6, 0).scale.y = 0.24;
    add(g, ball(0.18), mat('#7cf5d0', 0.1, { emissive: '#1f9e80', emissiveIntensity: 0.8 }), 0, 0.68, 0);
    add(g, cyl(0.015, 0.015, 0.55, 6), mat('#8f96b8'), 0, 0.27, 0);
  };
  const planetStand = (g: THREE.Group) => {
    add(g, cyl(0.015, 0.015, 0.5, 6), mat('#8f96b8'), 0, 0.25, 0);
    add(g, ball(0.27), mat('#e59a52', 0.55), 0, 0.65, 0);
    add(g, new THREE.TorusGeometry(0.43, 0.025, 6, 48), mat('#ffd79a', 0.4), 0, 0.65, 0).rotation.x = Math.PI / 2 + 0.35;
  };

  // Upper right and lower left quarters of the centre are free of card decks.
  if (theme === 'beach') {
    place(palm, 2.6, -2.9, 1.15);
    place(palm, 3.4, -1.9, 0.8);
    place(umbrella, -2.6, 2.5);
    place(beachBall, -1.5, 3.3);
  } else if (theme === 'ski') {
    place(pine, 2.3, -3.2, 1.1);
    place(pine, 3.2, -2.7, 0.85);
    place(pine, 3.4, -1.6, 0.65);
    place(chalet, 2.2, -2.0);
    place(snowman, -2.6, 2.6);
    place(pine, -3.4, 1.9, 0.8);
  } else if (theme === 'dogs') {
    place(doghouse, 2.7, -2.6, 1.15);
    place(hydrant, -2.5, 2.5);
    place(bone, -1.6, 3.2);
    place(bone, 3.3, -1.5, 0.7);
  } else if (theme === 'space') {
    place(rocket, 2.7, -2.7, 1.15);
    place(planetStand, -2.7, 2.5);
    place(saucer, -1.4, 3.3, 0.8);
  }
}
