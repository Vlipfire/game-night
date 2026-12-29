/** Playing pieces for Property Tycoon: cast metal figures on an enamel base, six per theme. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TycoonTheme } from './gameThemes';

type Paint = 'metal' | 'enamel' | 'dark';
interface Sculptor {
  add: (geo: THREE.BufferGeometry, x?: number, y?: number, z?: number, paint?: Paint) => THREE.Mesh;
}

const V = (pts: Array<[number, number]>) => pts.map(([x, y]) => new THREE.Vector2(x, y));
const lathe = (pts: Array<[number, number]>, seg = 28) => new THREE.LatheGeometry(V(pts), seg);
const cyl = (top: number, bottom: number, h: number, seg = 22) => new THREE.CylinderGeometry(top, bottom, h, seg);
const ball = (r: number) => new THREE.SphereGeometry(r, 22, 16);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cone = (r: number, h: number, seg = 22) => new THREE.ConeGeometry(r, h, seg);
const ring = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, 30, arc);
const rod = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 14);
const slab = (pts: Array<[number, number]>, depth: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  shape.splineThru(V([...pts.slice(1), pts[0]]));
  const b = 0.012;
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 16 }).translate(0, 0, -depth / 2);
};
const X = Math.PI / 2;

/** Figures stand on y = 0, face +z and are roughly 0.4 tall. */
const FIGURES = {
  hat: { label: 'Top Hat', build: ({ add }) => {
    add(lathe([[0, 0.03], [0.12, 0.03], [0.19, 0.05], [0.21, 0.035], [0.19, 0.02], [0.12, 0], [0, 0]]));
    add(lathe([[0, 0.33], [0.13, 0.33], [0.14, 0.315], [0.122, 0.16], [0.118, 0.03]]));
    add(cyl(0.123, 0.123, 0.055), 0, 0.065, 0, 'enamel');
  } },
  car: { label: 'Roadster', build: ({ add }) => {
    add(slab([[-0.21, 0.05], [-0.22, 0.12], [-0.1, 0.14], [-0.04, 0.15], [0.12, 0.13], [0.2, 0.1], [0.21, 0.05], [0, 0.04]], 0.13)).rotation.y = -X;
    add(box(0.12, 0.05, 0.014), 0, 0.18, 0.02).rotation.x = -0.35;
    add(box(0.11, 0.05, 0.08), 0, 0.155, -0.07, 'enamel');
    for (const x of [-0.085, 0.085]) for (const z of [-0.13, 0.13]) {
      add(ring(0.045, 0.02), x, 0.06, z, 'dark').rotation.y = X;
      add(cyl(0.03, 0.03, 0.03), x, 0.06, z).rotation.z = X;
    }
    for (const x of [-0.04, 0.04]) add(ball(0.02), x, 0.115, 0.205, 'enamel');
  } },
  yacht: { label: 'Yacht', build: ({ add }) => {
    add(slab([[-0.2, 0.1], [-0.17, 0.02], [0.1, 0.02], [0.24, 0.12], [0.05, 0.11]], 0.1)).rotation.y = -X;
    add(box(0.07, 0.05, 0.13), 0, 0.14, -0.04, 'enamel');
    add(cyl(0.008, 0.01, 0.38), 0, 0.29, 0.03);
    const sail = new THREE.Shape(V([[0, 0], [0.16, 0.01], [0.02, 0.3]]));
    add(new THREE.ExtrudeGeometry(sail, { depth: 0.012, bevelEnabled: false }), 0, 0.16, 0.015).rotation.y = X;
    const jib = new THREE.Shape(V([[0, 0], [-0.13, 0.01], [-0.01, 0.24]]));
    add(new THREE.ExtrudeGeometry(jib, { depth: 0.012, bevelEnabled: false }), 0, 0.16, 0.045, 'enamel').rotation.y = X;
  } },
  gem: { label: 'Diamond', build: ({ add }) => {
    add(lathe([[0, 0], [0.18, 0.2], [0.12, 0.28], [0, 0.28]], 8), 0, 0.05, 0, 'enamel');
    add(ring(0.06, 0.014), 0, 0.05, 0).rotation.x = X;
    for (let i = 0; i < 4; i++) add(rod(0.012, 0.13), Math.cos(i * X) * 0.075, 0.1, Math.sin(i * X) * 0.075).rotation.set(Math.sin(i * X) * 0.72, 0, -Math.cos(i * X) * 0.72);
  } },
  crown: { label: 'Crown', build: ({ add }) => {
    add(lathe([[0.15, 0], [0.165, 0.01], [0.165, 0.06], [0.15, 0.07], [0.15, 0]]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tall = i % 2 === 0;
      add(cone(0.05, tall ? 0.21 : 0.13, 4), Math.sin(a) * 0.15, tall ? 0.17 : 0.13, Math.cos(a) * 0.15).rotation.y = a;
      add(ball(tall ? 0.024 : 0.017), Math.sin(a) * 0.15, tall ? 0.285 : 0.205, Math.cos(a) * 0.15, tall ? 'enamel' : 'metal');
    }
    add(ball(0.125), 0, 0.07, 0, 'enamel').scale.y = 0.9;
  } },
  teapot: { label: 'Teapot', build: ({ add }) => {
    add(lathe([[0, 0], [0.09, 0], [0.1, 0.02], [0.155, 0.08], [0.16, 0.14], [0.11, 0.22], [0.08, 0.235], [0, 0.235]]));
    add(lathe([[0.085, 0.235], [0.075, 0.265], [0.02, 0.28], [0, 0.28]]), 0, 0, 0, 'enamel');
    add(ball(0.025), 0, 0.3, 0);
    add(ring(0.07, 0.016, Math.PI * 1.1), 0, 0.14, -0.15).rotation.set(0, X, 0.1);
    const spout = new THREE.CatmullRomCurve3([[0, 0.09, 0.13], [0, 0.12, 0.2], [0, 0.2, 0.23], [0, 0.24, 0.27]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    add(new THREE.TubeGeometry(spout, 16, 0.026, 10));
  } },

  surfboard: { label: 'Surfboard', build: ({ add }) => {
    const b = add(ball(0.5), 0, 0.22, 0);
    b.scale.set(0.23, 0.9, 0.05);
    b.rotation.x = -0.12;
    const s = add(box(0.022, 0.72, 0.056), 0, 0.22, 0, 'enamel');
    s.rotation.x = -0.12;
    s.scale.y = 0.9;
    add(cone(0.035, 0.08, 4), 0, 0.06, -0.03, 'enamel').rotation.x = -1.3;
  } },
  crab: { label: 'Crab', build: ({ add }) => {
    add(ball(0.13), 0, 0.12, 0, 'enamel').scale.set(1.25, 0.6, 0.95);
    for (const s of [-1, 1]) {
      add(rod(0.01, 0.05), s * 0.045, 0.21, 0.07);
      add(ball(0.02), s * 0.045, 0.25, 0.07, 'dark');
      for (let i = 0; i < 3; i++) add(rod(0.014, 0.1), s * 0.18, 0.065, -0.07 + i * 0.06).rotation.z = s * 0.8;
      add(rod(0.02, 0.08), s * 0.16, 0.14, 0.12).rotation.set(0.9, 0, -s * 0.6);
      const claw = add(ring(0.042, 0.02, Math.PI * 1.55), s * 0.17, 0.19, 0.18);
      claw.rotation.z = s > 0 ? 2 : 2.6;
    }
  } },
  sailboat: { label: 'Sailboat', build: ({ add }) => FIGURES.yacht.build({ add }) },
  palm: { label: 'Palm Tree', build: ({ add }) => {
    add(lathe([[0, 0.05], [0.1, 0.035], [0.16, 0], [0, 0]]));
    for (let i = 0; i < 6; i++) add(cyl(0.022, 0.03, 0.06, 12), i * i * 0.0025, 0.06 + i * 0.05, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.09, 0.05, 0], [0.17, -0.03, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
      const leaf = add(new THREE.TubeGeometry(c, 10, 0.03, 8), 0.06, 0.35, 0, 'enamel');
      leaf.scale.y = 0.75;
      leaf.rotation.y = a;
    }
    for (const x of [0.03, 0.09]) add(ball(0.024), x, 0.325, 0.03);
  } },
  icecream: { label: 'Ice Cream', build: ({ add }) => {
    add(cone(0.1, 0.24), 0, 0.12, 0).rotation.x = Math.PI;
    add(ring(0.098, 0.016), 0, 0.235, 0).rotation.x = X;
    add(ball(0.105), 0, 0.28, 0, 'enamel');
    add(ball(0.078), 0, 0.39, 0, 'enamel');
    add(ball(0.026), 0, 0.475, 0);
  } },
  bucket: { label: 'Sand Bucket', build: ({ add }) => {
    add(lathe([[0, 0], [0.105, 0], [0.145, 0.2], [0.16, 0.21], [0.155, 0.225], [0.135, 0.215], [0.13, 0.19], [0, 0.19]]), 0, 0, 0, 'enamel');
    add(ring(0.145, 0.01, Math.PI), 0, 0.21, 0);
    add(ball(0.125), 0, 0.185, 0).scale.y = 0.5;
    const blade = add(box(0.07, 0.1, 0.015), 0.03, 0.36, -0.02);
    blade.rotation.z = -0.35;
    add(rod(0.012, 0.12), 0.0, 0.27, -0.02).rotation.z = -0.35;
  } },

  skis: { label: 'Skis', build: ({ add }) => {
    for (const s of [-1, 1]) {
      const g = add(slab([[-0.025, 0], [-0.03, 0.3], [-0.022, 0.42], [0, 0.45], [0.022, 0.42], [0.03, 0.3], [0.025, 0]], 0.014), s * 0.05, 0, 0, 'enamel');
      g.rotation.z = s * 0.2;
      add(box(0.05, 0.05, 0.05), s * 0.02, 0.17, 0.025).rotation.z = s * 0.2;
      add(cyl(0.008, 0.008, 0.38), s * 0.14, 0.2, -0.02).rotation.z = -s * 0.1;
      add(ring(0.028, 0.006), s * 0.155, 0.05, -0.02).rotation.x = X;
      add(rod(0.014, 0.05), s * 0.123, 0.38, -0.02, 'dark');
    }
  } },
  snowman: { label: 'Snowman', build: ({ add }) => {
    add(ball(0.13), 0, 0.11, 0);
    add(ball(0.098), 0, 0.265, 0);
    add(ball(0.072), 0, 0.385, 0);
    add(ring(0.07, 0.02), 0, 0.335, 0, 'enamel').rotation.x = X;
    add(cone(0.014, 0.07), 0, 0.385, 0.1, 'enamel').rotation.x = X;
    add(cyl(0.075, 0.075, 0.012), 0, 0.44, 0, 'dark');
    add(cyl(0.05, 0.052, 0.075), 0, 0.48, 0, 'dark');
    for (const s of [-1, 1]) add(ball(0.009), s * 0.026, 0.405, 0.066, 'dark');
    for (const s of [-1, 1]) add(rod(0.008, 0.13), s * 0.14, 0.3, 0).rotation.z = -s * 1.1;
  } },
  sled: { label: 'Sled', build: ({ add }) => {
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([[0, 0.02, -0.2], [0, 0.02, 0.1], [0, 0.05, 0.19], [0, 0.13, 0.2], [0, 0.15, 0.15]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
      add(new THREE.TubeGeometry(c, 24, 0.013, 8), s * 0.09);
      for (const z of [-0.12, 0.06]) add(cyl(0.01, 0.01, 0.09), s * 0.09, 0.06, z);
    }
    for (const x of [-0.08, -0.027, 0.027, 0.08]) add(box(0.045, 0.018, 0.34), x, 0.115, -0.02, 'enamel');
    add(box(0.22, 0.02, 0.03), 0, 0.13, 0.1);
    add(box(0.22, 0.02, 0.03), 0, 0.13, -0.13);
  } },
  mug: { label: 'Cocoa Mug', build: ({ add }) => {
    add(lathe([[0, 0], [0.115, 0], [0.13, 0.02], [0.135, 0.24], [0.125, 0.255], [0.113, 0.24], [0.11, 0.2], [0, 0.2]]), 0, 0, 0, 'enamel');
    add(ring(0.07, 0.019, Math.PI), 0.13, 0.13, 0).rotation.z = -X;
    for (const [x, z] of [[-0.04, 0.03], [0.045, 0.02], [0, -0.05]]) add(box(0.05, 0.05, 0.05), x, 0.235, z).rotation.set(x * 9, z * 20, 0.3);
  } },
  pine: { label: 'Pine Tree', build: ({ add }) => {
    add(cyl(0.03, 0.036, 0.08), 0, 0.04, 0);
    [[0.17, 0.17, 0.13], [0.135, 0.16, 0.23], [0.095, 0.15, 0.33]].forEach(([r, h, y], i) => add(cone(r, h, 9), 0, y, 0, 'enamel').rotation.y = i * 0.35);
    add(new THREE.OctahedronGeometry(0.035, 0), 0, 0.435, 0);
  } },
  penguin: { label: 'Penguin', build: ({ add }) => {
    add(lathe([[0, 0], [0.1, 0.01], [0.135, 0.09], [0.12, 0.2], [0.08, 0.28], [0.082, 0.33], [0.06, 0.385], [0, 0.4]]));
    add(ball(0.1), 0, 0.13, 0.055, 'enamel').scale.set(0.95, 1.2, 0.85);
    add(cone(0.022, 0.07), 0, 0.33, 0.1, 'enamel').rotation.x = X;
    for (const s of [-1, 1]) {
      add(ball(0.012), s * 0.034, 0.355, 0.07, 'dark');
      add(ball(0.09), s * 0.13, 0.18, 0).scale.set(0.22, 1, 0.55);
      add(ball(0.05), s * 0.055, 0.015, 0.07, 'enamel').scale.set(0.9, 0.35, 1.3);
    }
  } },

  dog: { label: 'Terrier', build: ({ add }) => {
    add(rod(0.075, 0.14), 0, 0.17, -0.02).rotation.x = X;
    for (const x of [-0.045, 0.045]) for (const z of [-0.11, 0.07]) add(rod(0.022, 0.07), x, 0.06, z);
    add(ball(0.075), 0, 0.29, 0.12);
    add(rod(0.045, 0.06), 0, 0.23, 0.09).rotation.x = 0.5;
    add(box(0.065, 0.055, 0.09), 0, 0.27, 0.2);
    add(ball(0.017), 0, 0.29, 0.25, 'dark');
    for (const s of [-1, 1]) {
      add(cone(0.028, 0.08, 4), s * 0.045, 0.37, 0.1);
      add(ball(0.01), s * 0.03, 0.31, 0.185, 'dark');
    }
    add(rod(0.015, 0.08), 0, 0.27, -0.16).rotation.x = -0.4;
    add(ring(0.058, 0.014), 0, 0.225, 0.095, 'enamel').rotation.x = X - 0.5;
  } },
  bone: { label: 'Bone', build: ({ add }) => {
    add(rod(0.042, 0.2), 0, 0.22, 0).rotation.z = 0.5;
    for (const e of [-1, 1]) for (const s of [-1, 1]) {
      const a = 0.5;
      const lx = s * 0.045;
      const ly = e * 0.14;
      add(ball(0.06), lx * Math.cos(a) - ly * Math.sin(a), 0.22 + lx * Math.sin(a) + ly * Math.cos(a), 0);
    }
    add(ring(0.052, 0.014), 0, 0.22, 0, 'enamel').rotation.set(X, 0.5, 0);
  } },
  paw: { label: 'Paw Print', build: ({ add }) => {
    add(ball(0.11), 0, 0.13, 0, 'enamel').scale.set(1.15, 0.9, 0.55);
    for (const [x, y] of [[-0.12, 0.25], [-0.043, 0.31], [0.043, 0.31], [0.12, 0.25]]) add(ball(0.045), x, y, 0).scale.set(0.9, 1.2, 0.8);
  } },
  hydrant: { label: 'Hydrant', build: ({ add }) => {
    add(lathe([[0, 0], [0.13, 0], [0.13, 0.03], [0.095, 0.045], [0.09, 0.23], [0.115, 0.24], [0.115, 0.265], [0.085, 0.31], [0.03, 0.34], [0.03, 0.375], [0, 0.375]]), 0, 0, 0, 'enamel');
    for (const s of [-1, 1]) add(cyl(0.045, 0.045, 0.05, 8), s * 0.115, 0.17, 0).rotation.z = X;
    add(cyl(0.055, 0.055, 0.05, 8), 0, 0.16, 0.105).rotation.x = X;
  } },
  bowl: { label: 'Food Bowl', build: ({ add }) => {
    add(lathe([[0, 0], [0.19, 0], [0.195, 0.02], [0.155, 0.14], [0.14, 0.15], [0.125, 0.135], [0.12, 0.09], [0, 0.09]]), 0, 0, 0, 'enamel');
    for (let i = 0; i < 16; i++) add(ball(0.032), Math.cos(i * 2.4) * 0.028 * Math.sqrt(i), 0.15 + (i < 5 ? 0.035 : 0), Math.sin(i * 2.4) * 0.028 * Math.sqrt(i)).scale.y = 0.75;
  } },
  doghouse: { label: 'Dog House', build: ({ add }) => {
    add(slab([[-0.12, 0], [-0.12, 0.17], [0, 0.29], [0.12, 0.17], [0.12, 0]].flatMap((p, i, a) => (i < a.length - 1 ? [p, [(p[0] + a[i + 1][0]) / 2, (p[1] + a[i + 1][1]) / 2]] : [p])) as Array<[number, number]>, 0.24));
    for (const s of [-1, 1]) add(box(0.2, 0.025, 0.31), s * 0.08, 0.255, 0, 'enamel').rotation.z = -s * 0.76;
    add(cyl(0.055, 0.055, 0.02), 0, 0.1, 0.13, 'dark').rotation.x = X;
    add(box(0.11, 0.1, 0.02), 0, 0.05, 0.13, 'dark');
  } },

  rocket: { label: 'Rocket', build: ({ add }) => {
    add(lathe([[0, 0.08], [0.06, 0.08], [0.085, 0.14], [0.09, 0.25], [0.065, 0.36], [0.025, 0.44], [0, 0.47]]));
    add(ball(0.032), 0, 0.28, 0.075, 'dark');
    add(ring(0.034, 0.009), 0, 0.28, 0.084, 'enamel');
    add(cone(0.05, 0.08), 0, 0.045, 0, 'enamel');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const fin = add(slab([[0, 0.05], [0.09, -0.06], [0.1, 0.02], [0.02, 0.16]], 0.012), Math.sin(a) * 0.065, 0.08, Math.cos(a) * 0.065, 'enamel');
      fin.rotation.y = a - X;
    }
  } },
  saucer: { label: 'Saucer', build: ({ add }) => {
    add(lathe([[0, 0.13], [0.08, 0.13], [0.2, 0.19], [0.215, 0.205], [0.2, 0.22], [0.09, 0.26], [0, 0.26]]));
    add(ball(0.095), 0, 0.25, 0, 'enamel').scale.y = 0.95;
    for (let i = 0; i < 8; i++) add(ball(0.016), Math.cos(i * 0.785) * 0.16, 0.235, Math.sin(i * 0.785) * 0.16, 'enamel');
    for (let i = 0; i < 3; i++) add(rod(0.01, 0.12), Math.cos(i * 2.09) * 0.11, 0.075, Math.sin(i * 2.09) * 0.11).rotation.set(-Math.sin(i * 2.09) * 0.35, 0, Math.cos(i * 2.09) * 0.35);
  } },
  planet: { label: 'Ringed Planet', build: ({ add }) => {
    add(cyl(0.012, 0.03, 0.1), 0, 0.05, 0);
    add(ball(0.125), 0, 0.22, 0, 'enamel');
    add(lathe([[0.16, 0], [0.225, 0], [0.225, 0.012], [0.16, 0.012], [0.16, 0]], 44), 0, 0.22, 0).rotation.set(0.35, 0, 0.3);
  } },
  astronaut: { label: 'Astronaut', build: ({ add }) => {
    add(rod(0.08, 0.06), 0, 0.2, 0);
    add(ball(0.085), 0, 0.36, 0);
    add(ball(0.066), 0, 0.36, 0.035, 'dark').scale.set(1, 0.82, 0.95);
    add(box(0.13, 0.15, 0.06), 0, 0.22, -0.09, 'enamel');
    add(box(0.06, 0.04, 0.02), 0, 0.22, 0.08, 'enamel');
    for (const s of [-1, 1]) {
      add(rod(0.033, 0.06), s * 0.042, 0.065, 0);
      add(rod(0.028, 0.08), s * 0.11, 0.22 + (s > 0 ? 0.06 : 0), 0).rotation.z = s > 0 ? -2.3 : -0.4;
    }
  } },
  rover: { label: 'Rover', build: ({ add }) => {
    add(box(0.15, 0.06, 0.24), 0, 0.11, 0);
    add(box(0.17, 0.012, 0.13), 0, 0.16, -0.06, 'enamel');
    for (const x of [-0.105, 0.105]) for (const z of [-0.11, 0, 0.11]) add(cyl(0.045, 0.045, 0.04), x, 0.045, z, 'dark').rotation.z = X;
    add(cyl(0.009, 0.011, 0.16), 0.03, 0.22, 0.08);
    add(box(0.075, 0.04, 0.04), 0.03, 0.31, 0.085, 'enamel');
    add(lathe([[0, 0], [0.04, 0.012], [0.06, 0.035]]), -0.05, 0.2, -0.06).rotation.x = 0.5;
  } },
  satellite: { label: 'Satellite', build: ({ add }) => {
    add(cyl(0.01, 0.03, 0.14), 0, 0.07, 0);
    add(cyl(0.05, 0.05, 0.14, 10), 0, 0.21, 0);
    for (const s of [-1, 1]) {
      add(rod(0.008, 0.05), s * 0.075, 0.21, 0).rotation.z = X;
      add(box(0.13, 0.11, 0.012), s * 0.165, 0.21, 0, 'enamel').rotation.x = -0.35;
    }
    add(lathe([[0, 0], [0.05, 0.015], [0.08, 0.05]]), 0, 0.285, 0);
    add(ball(0.013), 0, 0.345, 0, 'enamel');
  } },
} satisfies Record<string, { label: string; build: (s: Sculptor) => void }>;

export type TokenId = keyof typeof FIGURES;
export const tokenLabel = (id: TokenId) => FIGURES[id].label;

const CITY: TokenId[] = ['hat', 'car', 'yacht', 'gem', 'crown', 'teapot'];
export const THEME_TOKENS: Record<TycoonTheme, TokenId[]> = {
  classic: CITY,
  gatsby: CITY,
  coastal: ['yacht', 'crab', 'car', 'palm', 'teapot', 'crown'],
  cyber: ['car', 'gem', 'rover', 'satellite', 'crown', 'hat'],
  beach: ['surfboard', 'crab', 'sailboat', 'palm', 'icecream', 'bucket'],
  ski: ['skis', 'snowman', 'sled', 'mug', 'pine', 'penguin'],
  dogs: ['dog', 'bone', 'paw', 'hydrant', 'bowl', 'doghouse'],
  space: ['rocket', 'saucer', 'planet', 'astronaut', 'rover', 'satellite'],
};

/** Gives `player` this piece; whoever held it takes the one given up. */
export function chooseToken(current: TokenId[], player: number, token: TokenId): TokenId[] {
  const next = [...current];
  const holder = next.indexOf(token);
  if (holder >= 0) next[holder] = next[player];
  next[player] = token;
  return next;
}

export function createToken(id: TokenId, colorHex: string): THREE.Group {
  const mats: Record<Paint, THREE.Material> = {
    metal: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d2cdc2').lerp(new THREE.Color(colorHex), 0.1), metalness: 1, roughness: 0.27,
    }),
    enamel: new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.28, metalness: 0.1, clearcoat: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: '#221f22', roughness: 0.35, metalness: 0.3 }),
  };
  const g = new THREE.Group();
  const add: Sculptor['add'] = (geo, x = 0, y = 0, z = 0, paint = 'metal') => {
    const m = new THREE.Mesh(geo, mats[paint]);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    figure.add(m);
    return m;
  };
  const figure = new THREE.Group();
  figure.position.y = 0.075;
  FIGURES[id].build({ add });
  const base = new THREE.Mesh(lathe([[0, 0], [0.205, 0], [0.215, 0.015], [0.205, 0.04], [0.185, 0.05], [0.18, 0.07], [0.17, 0.078], [0, 0.078]], 36), mats.enamel);
  base.castShadow = base.receiveShadow = true;
  g.add(base, figure);
  return g;
}

const thumbs = new Map<string, string>();

/** Small pictures of the pieces for the setup screen, drawn once and kept. */
export function renderTokenThumbs(ids: TokenId[], colorHex: string): Record<string, string> {
  const missing = ids.filter((id) => !thumbs.has(id + colorHex));
  if (missing.length > 0) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(144, 144);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.62;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
    camera.position.set(0.55, 0.62, 1.15);
    camera.lookAt(0, 0.27, 0);
    for (const id of missing) {
      const scene = new THREE.Scene();
      scene.environment = env.texture;
      const key = new THREE.DirectionalLight('#ffe9c9', 2.4);
      key.position.set(-1, 2, 1.5);
      const token = createToken(id, colorHex);
      scene.add(key, token);
      renderer.render(scene, camera);
      thumbs.set(id + colorHex, renderer.domElement.toDataURL());
      token.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    }
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return Object.fromEntries(ids.map((id) => [id, thumbs.get(id + colorHex)!]));
}
