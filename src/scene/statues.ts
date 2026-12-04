import * as THREE from "three";
import { Builder, V3, jaggedCylinder, rockGeometry } from "./build";
import { Mats } from "./materials";
import { mulberry32, vnoise } from "./noise";

export interface Anchor {
  id: string;
  local: V3;
  yaw?: number;
  pitch?: number;
}
export interface Structure {
  group: THREE.Group;
  relics: Anchor[];
  symbols: Anchor[];
}

type Profile = [number, number][];

function lathe(profile: Profile, scale: number, seg = 22, jagTop = 0, jagBottom = 0, seed = 1): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r * scale, y * scale));
  const g = new THREE.LatheGeometry(pts, seg);
  const pos = g.attributes.position as THREE.BufferAttribute;
  let maxY = -Infinity;
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    maxY = Math.max(maxY, pos.getY(i));
    minY = Math.min(minY, pos.getY(i));
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    if (jagTop > 0 && y > maxY - 1e-4) pos.setY(i, y - vnoise(x * 0.9 + seed * 5.1, z * 0.9 + seed) * jagTop);
    if (jagBottom > 0 && y < minY + 1e-4) pos.setY(i, y + vnoise(x * 0.9 - seed * 3.7, z * 0.9 + seed * 2) * jagBottom);
  }
  g.computeVertexNormals();
  return g;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** A monumental carved head, face toward local +Z */
function addHead(b: Builder, m: Mats, pos: V3, rot: V3, s: number) {
  b.with(
    pos,
    rot,
    () => {
      b.add(new THREE.SphereGeometry(1, 22, 16), m.marble, [0, 0, 0], [0, 0, 0], [1.0, 1.28, 1.08]);
      b.add(box(0.26, 0.85, 0.36), m.marble, [0, -0.1, 1.08], [0.2, 0, 0]);
      b.add(box(1.6, 0.2, 0.4), m.marble, [0, 0.42, 0.98]);
      b.add(new THREE.SphereGeometry(0.19, 8, 6), m.void, [-0.42, 0.24, 1.0]);
      b.add(new THREE.SphereGeometry(0.19, 8, 6), m.void, [0.42, 0.24, 1.0]);
      b.add(box(0.62, 0.12, 0.2), m.marble, [0, -0.52, 1.02]);
      b.add(new THREE.ConeGeometry(0.8, 1.7, 10), m.marble, [0, -1.5, 0.55], [0.25, 0, Math.PI], [1, 1, 0.7]);
      b.add(new THREE.TorusGeometry(1.0, 0.1, 6, 28), m.marble, [0, 0.85, 0.02], [Math.PI / 2, 0, 0], [1.03, 1.1, 1.0]);
      b.add(new THREE.SphereGeometry(0.28, 8, 6), m.marble, [-1.0, 0, 0.1], [0, 0, 0], [0.35, 1, 0.6]);
      b.add(new THREE.SphereGeometry(0.28, 8, 6), m.marble, [1.0, 0, 0.1], [0, 0, 0], [0.35, 1, 0.6]);
    },
    s
  );
}

const ROBE_LOWER: Profile = [
  [1.3, 0],
  [1.22, 0.6],
  [1.06, 2.0],
  [0.94, 3.4],
  [0.85, 4.8],
  [0.8, 5.8],
  [0.74, 6.6],
];
const ROBE_UPPER: Profile = [
  [0.76, 0],
  [0.82, 0.5],
  [0.92, 1.4],
  [1.02, 2.3],
  [1.06, 3.0],
  [0.9, 3.5],
  [0.5, 3.8],
  [0.28, 4.1],
];

function rubble(b: Builder, mat: THREE.Material, rnd: () => number, n: number, cx: number, cz: number, r: number, size: number) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28;
    const d = Math.sqrt(rnd()) * r;
    const s = size * (0.35 + rnd() * 0.9);
    b.add(rockGeometry(1, (rnd() * 90) | 0, 0, 0.75), mat, [cx + Math.cos(a) * d, s * 0.25, cz + Math.sin(a) * d], [rnd() * 3, rnd() * 3, rnd() * 3], [s, s * 0.8, s * 1.1]);
  }
}

/** The giant standing figure, snapped at the waist, with its head, torso and trident strewn about. */
export function buildColossus(m: Mats): Structure {
  const b = new Builder();
  const rnd = mulberry32(5);
  const S = 1.8;
  // pedestal
  b.add(box(9.4, 1.4, 9.4), m.marble, [0, 0.3, 0]);
  b.add(box(7.6, 3.2, 7.6), m.marble, [0, 2.9, 0]);
  b.add(box(8.4, 0.5, 8.4), m.marble, [0, 4.75, 0]);
  const top = 5.0;
  // lower body
  b.add(lathe(ROBE_LOWER, S, 24, 1.6, 0, 3), m.marbleDS, [0, top, 0]);
  b.add(new THREE.CylinderGeometry(1.2, 1.2, 0.3, 14), m.darkStone, [0, top + 6.6 * S - 0.9, 0]);
  // staff + gripping forearm
  b.add(jaggedCylinder(0.2, 0.26, 11, 8, 0.7, 4, 0.1), m.bronze, [3.2, top + 5.5, 0.9]);
  b.add(new THREE.CylinderGeometry(0.5, 0.58, 2.2, 10), m.marble, [2.2, top + 8.0, 0.6], [0, 0, Math.PI / 2.1]);
  b.add(new THREE.SphereGeometry(0.62, 12, 10), m.marble, [3.2, top + 8.1, 0.8]);
  // fallen upper torso
  b.with([11, 2.1, 6.5], [0.15, 0.9, Math.PI / 2 - 0.12], () => {
    b.add(lathe(ROBE_UPPER, S, 22, 0.5, 1.4, 8), m.marbleDS, [0, 0, 0]);
    b.add(new THREE.CylinderGeometry(1.0, 1.0, 5.4 * 1.1, 14), m.marble, [0, 3.0 * S - 0.4, 0], [0, 0, Math.PI / 2]);
    b.add(jaggedCylinder(0.78, 0.95, 3.2, 12, 0.8, 9, 0.2), m.marble, [3.8, 3.0 * S - 0.4, 0], [0, 0, -Math.PI / 2]);
  });
  // head lying on its back
  addHead(b, m, [7.2, 1.7, 14], [-1.12, 0.5, 0.25], 2.0);
  // fallen trident head
  b.with([-9, 0.4, 9], [0, -0.6, 0], () => {
    b.add(new THREE.CylinderGeometry(0.22, 0.22, 5, 8), m.bronze, [0, 0, 0], [0, 0, Math.PI / 2]);
    b.add(box(0.4, 0.3, 2.6), m.bronze, [2.6, 0, 0]);
    [-1.1, 0, 1.1].forEach((z) => b.add(new THREE.ConeGeometry(0.2, 2.2, 6), m.bronze, [3.8, 0, z], [0, 0, -Math.PI / 2]));
    [-1.1, 1.1].forEach((z) => b.add(new THREE.ConeGeometry(0.14, 0.7, 5), m.bronze, [2.7, 0, z * 0.82], [0, 0, Math.PI]));
  });
  rubble(b, m.marble, rnd, 26, 0, 0, 16, 1.2);
  const group = b.build();
  return {
    group,
    relics: [{ id: "crown", local: [4.1, 0.85, 13.6] }],
    symbols: [{ id: "eye", local: [0, 2.9, -3.84], yaw: Math.PI }],
  };
}

/** Two giant legs and a hand: all that is left of the Sentinel. */
export function buildSentinel(m: Mats): Structure {
  const b = new Builder();
  const rnd = mulberry32(21);
  const prof: Profile = [
    [1.08, 0],
    [1.12, 0.4],
    [0.96, 1.0],
    [0.8, 2.4],
    [0.78, 3.6],
    [0.82, 4.6],
    [0.9, 5.2],
  ];
  b.add(box(10.5, 1.2, 6.6), m.marble, [0, 0.1, 0]);
  b.add(box(9.2, 0.5, 5.4), m.marble, [0, 0.95, 0]);
  const y0 = 1.2;
  b.add(lathe(prof, 1.5, 18, 1.2, 0, 5), m.marbleDS, [-1.9, y0, 0]);
  b.add(lathe(prof.slice(0, 5), 1.5, 18, 0.8, 0, 6), m.marbleDS, [1.9, y0, 0]);
  [-1.9, 1.9].forEach((x) => {
    b.add(box(1.9, 0.5, 3.0), m.marble, [x, y0 + 0.2, 0.9]);
    b.add(box(1.5, 0.28, 0.4), m.darkStone, [x, y0 + 0.5, 1.9]);
  });
  // hand, fingers curled on the sand
  b.with([8.6, 0.55, 3.5], [0, -0.5, 0.1], () => {
    b.add(box(2.8, 1.0, 3.2), m.marble, [0, 0, 0], [0, 0, 0.08]);
    [-1.0, -0.35, 0.3, 0.95].forEach((x, i) => b.add(box(0.58, 0.55, 2.2 - i * 0.2), m.marble, [x, -0.1, 2.5 - i * 0.12], [0.1 * i, 0, 0]));
    b.add(box(0.7, 0.6, 1.9), m.marble, [-1.9, 0.1, 0.5], [0, 0.7, 0]);
  });
  addHead(b, m, [-8.4, 0.9, 5.4], [-0.5, 0.9, 0.2], 1.5);
  // altar block for the mask
  b.add(box(1.5, 0.9, 1.5), m.marble, [0, 1.45, 3.6]);
  rubble(b, m.marble, rnd, 14, 0, 2, 11, 0.9);
  return { group: b.build(), relics: [{ id: "mask", local: [0, 2.4, 3.6] }], symbols: [] };
}

/** Smaller robed statues that line the avenue. variant: 0 headless, 1 snapped at waist, 2 toppled */
export function addSmallStatue(b: Builder, m: Mats, pos: V3, rotY: number, variant: number, s = 1) {
  const prof: Profile = [
    [0.82, 0],
    [0.76, 0.8],
    [0.64, 2.0],
    [0.56, 3.0],
    [0.6, 3.6],
    [0.7, 4.2],
    [0.46, 4.65],
    [0.22, 4.85],
  ];
  const k = 0.6 * s;
  b.with(pos, [0, rotY, 0], () => {
    b.add(box(1.8, 1.4, 1.8), m.marble, [0, 0.6, 0]);
    b.add(box(2.1, 0.25, 2.1), m.marble, [0, 1.42, 0]);
    if (variant === 0) {
      b.add(lathe(prof, k, 14, 0, 0, variant), m.marbleDS, [0, 1.55, 0]);
      b.add(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 0.4 * s, 8), m.marble, [0, 1.55 + 4.85 * k + 0.1, 0]);
    } else if (variant === 1) {
      b.add(lathe(prof.slice(0, 5), k, 14, 0.5, 0, variant + 3), m.marbleDS, [0, 1.55, 0]);
    } else {
      b.add(lathe(prof, k, 14, 0, 0.3, 2), m.marbleDS, [2.4 * s, 0.55 * s, 0.9], [0, 0, Math.PI / 2 - 0.1]);
    }
  });
}
