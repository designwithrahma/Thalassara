import * as THREE from "three";
import { Builder, V3, archPlate, jaggedCylinder, rockGeometry, ruinedWall } from "./build";
import { Mats } from "./materials";
import { mulberry32 } from "./noise";
import { Structure, addSmallStatue } from "./statues";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const PI = Math.PI;

function scatterBlocks(b: Builder, m: Mats, rnd: () => number, n: number, cx: number, cz: number, rmin: number, rmax: number, mat: THREE.Material, size = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * PI * 2;
    const d = rmin + rnd() * (rmax - rmin);
    const s = size * (0.5 + rnd());
    if (rnd() < 0.5) {
      b.add(box(s * 1.6, s * 0.8, s), mat, [cx + Math.cos(a) * d, s * 0.3, cz + Math.sin(a) * d], [(rnd() - 0.5) * 0.6, rnd() * 3, (rnd() - 0.5) * 0.6]);
    } else {
      b.add(rockGeometry(1, (rnd() * 200) | 0, 0, 0.7), mat, [cx + Math.cos(a) * d, s * 0.2, cz + Math.sin(a) * d], [rnd() * 3, rnd() * 3, rnd() * 3], [s, s * 0.7, s * 1.2]);
    }
  }
  void m;
}

/* ------------------------------------------------------------------ */
/*  TEMPLE OF TIDES - a Doric-style peristyle, front faces +Z          */
/* ------------------------------------------------------------------ */
export function buildTemple(m: Mats): Structure {
  const b = new Builder();
  const rnd = mulberry32(11);
  const W = 24;
  const D = 14;
  b.add(box(W + 5, 2.0, D + 5), m.marble, [0, -0.3, 0]);
  b.add(box(W + 2.6, 0.6, D + 2.6), m.marble, [0, 1.0, 0]);
  b.add(box(W, 0.6, D), m.marble, [0, 1.6, 0]);
  const fy = 1.9;
  const H = 7.2;
  const R = 0.78;
  type St = "full" | "broken" | "stump" | "fallen";

  const column = (x: number, z: number, st: St, i: number) => {
    b.add(box(1.9, 0.3, 1.9), m.marble, [x, fy + 0.15, z]);
    if (st === "full") {
      b.add(jaggedCylinder(R * 0.8, R, H, 18, 0, 0, 0, 16), m.marble, [x, fy + 0.3 + H / 2, z]);
      b.add(cyl(R * 1.25, R * 0.82, 0.4, 18), m.marble, [x, fy + 0.3 + H + 0.2, z]);
      b.add(box(2.0, 0.35, 2.0), m.marble, [x, fy + 0.3 + H + 0.58, z]);
    } else if (st === "broken") {
      const h = 2.8 + rnd() * 3.2;
      b.add(jaggedCylinder(R * 0.9, R, h, 18, 1.1, i + 1, (rnd() - 0.5) * 0.4, 16), m.marble, [x, fy + 0.3 + h / 2, z]);
    } else if (st === "stump") {
      const h = 0.9 + rnd() * 0.9;
      b.add(jaggedCylinder(R, R, h, 18, 0.6, i + 5, 0.1, 16), m.marble, [x, fy + 0.3 + h / 2, z]);
    } else {
      b.add(jaggedCylinder(R, R, 0.7, 18, 0.4, i + 9, 0, 16), m.marble, [x, fy + 0.65, z]);
      for (let k = 0; k < 4; k++) {
        b.add(cyl(R * 0.88, R * 0.9, 1.9, 16), m.marble, [x + k * 0.5 + 0.2, 0.75, z + 4.2 + k * 2.05], [PI / 2, 0, (rnd() - 0.5) * 0.15], 1);
      }
      b.add(cyl(R * 1.25, R * 0.82, 0.4, 16), m.marble, [x + 2.4, 0.9, z + 12.9], [PI / 2 - 0.2, 0, 0.3]);
      b.add(box(2.0, 0.35, 2.0), m.marble, [x + 3.2, 0.4, z + 12.8], [0.1, 0.5, 0.2]);
    }
  };
  const beamY = fy + 0.3 + H + 0.4 + 0.35;
  const beam = (x0: number, z0: number, x1: number, z1: number) => {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const alongX = Math.abs(z1 - z0) < 0.01;
    const L = (alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0)) + 2.0;
    const dims = (h: number, t: number): V3 => (alongX ? [L, h, t] : [t, h, L]);
    b.add(box(...dims(1.3, 1.9)), m.marble, [cx, beamY + 0.65, cz]);
    b.add(box(...dims(1.1, 1.7)), m.marble, [cx, beamY + 1.85, cz]);
    b.add(box(...(alongX ? ([L + 0.5, 0.4, 2.5] as V3) : ([2.5, 0.4, L + 0.5] as V3))), m.marble, [cx, beamY + 2.6, cz]);
  };

  const xs = [-10, -6, -2, 2, 6, 10];
  const front: St[] = ["full", "broken", "full", "full", "fallen", "broken"];
  const back: St[] = ["broken", "full", "full", "broken", "full", "stump"];
  xs.forEach((x, i) => column(x, 5.6, front[i], i));
  xs.forEach((x, i) => column(x, -5.6, back[i], i + 10));
  const sideZ = [-1.87, 1.87];
  const left: St[] = ["full", "stump"];
  const right: St[] = ["broken", "full"];
  sideZ.forEach((z, i) => {
    column(-10, z, left[i], i + 20);
    column(10, z, right[i], i + 30);
  });
  beam(-2, 5.6, 2, 5.6);
  beam(-10, 1.87, -10, 5.6);
  beam(-6, -5.6, -2, -5.6);
  // fragment of the pediment
  const ped = new THREE.Shape();
  ped.moveTo(-2.7, 0);
  ped.lineTo(2.7, 0);
  ped.lineTo(2.3, 0.35);
  ped.lineTo(1.3, 0.95);
  ped.lineTo(1.6, 1.3);
  ped.lineTo(0.6, 1.95);
  ped.lineTo(0, 2.3);
  ped.lineTo(-2.7, 0);
  const pg = new THREE.ExtrudeGeometry(ped, { depth: 1.5, bevelEnabled: false });
  pg.translate(0, 0, -0.75);
  b.add(pg, m.marble, [0, beamY + 2.8, 5.6]);

  // cella
  b.add(ruinedWall(14, 8, 0.9, 3, 4.8), m.marble, [0, fy, -4.0]);
  b.add(ruinedWall(7.6, 6.5, 0.9, 4, 2.4), m.marble, [-6.8, fy, -0.2], [0, PI / 2, 0]);
  b.add(ruinedWall(7.6, 6.5, 0.9, 5, 2.0), m.marble, [6.8, fy, -0.2], [0, PI / 2, 0]);
  // altar
  b.add(box(3.0, 1.2, 1.5), m.marble, [0, fy + 0.6, -2.4]);
  b.add(box(3.5, 0.22, 1.9), m.marble, [0, fy + 1.3, -2.4]);
  // collapsed roof slabs + a snapped lintel on the steps
  b.add(box(3.4, 0.5, 1.6), m.marble, [-3.5, fy + 0.5, 1.5], [0.15, 0.4, 0.28]);
  b.add(box(5.5, 0.9, 1.5), m.marble, [11.5, 0.6, 9.5], [0.1, 0.6, 0.12]);

  addSmallStatue(b, m, [-17.5, 0, 8.5], 0.3, 0, 1.15);
  addSmallStatue(b, m, [17.5, 0, 8.5], -0.3, 1, 1.15);
  scatterBlocks(b, m, rnd, 34, 0, 0, 14, 24, m.marble, 1.1);
  return {
    group: b.build(),
    relics: [{ id: "tablet", local: [0, fy + 2.15, -2.4] }],
    symbols: [{ id: "wave", local: [0, fy + 3.2, -3.52], yaw: 0 }],
  };
}

/* ------------------------------------------------------------------ */
/*  EASTERN HALL (mosque) - domed prayer hall, minarets, courtyard     */
/* ------------------------------------------------------------------ */
export function buildMosque(m: Mats): Structure {
  const b = new Builder();
  const rnd = mulberry32(31);
  b.add(box(30, 1.4, 38), m.sandstone, [0, -0.2, 2]);
  const y0 = 0.5;
  // hall
  b.add(ruinedWall(24, 10.5, 1.0, 21, 8.4, [-7, 0, 7].map((x) => ({ x, w: 2.0, h: 3.6, y: 3.8 }))), m.sandstone, [0, y0, -11]);
  b.add(ruinedWall(12, 10.5, 1.0, 22, 8.4, [-3, 3].map((x) => ({ x, w: 2.0, h: 3.6, y: 3.8 }))), m.sandstone, [-12, y0, -5], [0, PI / 2, 0]);
  b.add(ruinedWall(12, 10, 1.0, 25, 3.2), m.sandstone, [12, y0, -5], [0, PI / 2, 0]);
  b.add(ruinedWall(24, 10, 1.0, 23, 6.2, [-8, 8].map((x) => ({ x, w: 2.6, h: 4.4, y: 0 }))), m.sandstone, [0, y0, 1]);
  // pishtaq (portal frame)
  b.add(ruinedWall(9.6, 13.5, 1.4, 24, 10.6, [{ x: 0, w: 5.2, h: 8.4, y: 0 }]), m.turquoiseSolid, [0, y0, 1.25]);
  // dome supports
  [-6, 6].forEach((x) => [-10.2, 0.2].forEach((z) => b.add(box(2.0, 9.5, 2.0), m.sandstone, [x, y0 + 4.75, z])));
  b.add(box(14, 0.8, 12.6), m.sandstone, [0, 9.9, -5]);
  b.add(box(5.2, 0.7, 12), m.sandstone, [-9.5, 9.2, -5]);
  b.add(box(3.6, 0.7, 6), m.sandstone, [10.2, 9.0, -8], [0, 0, 0.16]);
  // drum + dome with a collapsed wedge
  const wedgeStart = 2.95;
  const wedgeLen = 5.2;
  b.add(new THREE.CylinderGeometry(6.1, 6.1, 3.2, 28, 1, true, wedgeStart - PI / 2, wedgeLen), m.sandstone, [0, 11.9, -5]);
  b.add(new THREE.SphereGeometry(6.2, 30, 14, wedgeStart, wedgeLen, 0, PI / 2), m.turquoise, [0, 13.5, -5]);
  b.add(new THREE.TorusGeometry(6.15, 0.18, 6, 36), m.gold, [0, 13.52, -5], [PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) {
    const a = wedgeStart - PI / 2 + 0.4 + i * 0.55;
    if (a > wedgeStart - PI / 2 + wedgeLen - 0.2) break;
    b.add(archPlate(1.0, 2.0), m.void, [Math.sin(a) * 6.13, 10.9, -5 + Math.cos(a) * 6.13], [0, a, 0]);
  }
  b.add(new THREE.ConeGeometry(0.25, 2.6, 8), m.gold, [0.4, 19.9, -5], [0, 0, 0.18]);
  b.add(new THREE.SphereGeometry(0.4, 10, 8), m.gold, [0.1, 19.0, -5]);

  // minarets
  const minaret = (x: number, tall: boolean) => {
    const bh = tall ? 3.2 : 2.4;
    b.add(box(3.6, bh, 3.6), m.sandstone, [x, y0 + bh / 2, 2.5]);
    if (tall) {
      b.add(jaggedCylinder(1.1, 1.35, 11.3, 14, 0, 0), m.sandstone, [x, y0 + bh + 5.65, 2.5]);
      b.add(cyl(1.95, 1.7, 0.6, 14), m.sandstone, [x, 15.0, 2.5]);
      b.add(jaggedCylinder(0.95, 1.05, 5.5, 12, 2.4, 3, 0.15), m.sandstone, [x, 18.1, 2.5]);
      b.add(new THREE.ConeGeometry(1.3, 3.6, 12), m.turquoiseSolid, [x + 6.5, 1.3, 6.5], [0.1, 0.7, PI / 2 + 0.2]);
    } else {
      b.add(jaggedCylinder(1.0, 1.3, 7, 12, 2.6, 7, 0.1), m.sandstone, [x, y0 + bh + 3.5, 2.5]);
    }
  };
  minaret(-15.2, true);
  minaret(15.2, false);

  // courtyard arcades (round arches)
  const arcs = [-6.8, -3.4, 0, 3.4, 6.8].map((x) => ({ x, w: 2.4, h: 3.6, y: 0, pointed: false }));
  b.add(ruinedWall(17, 5.4, 0.9, 41, 4.6, arcs), m.sandstone, [-13.2, y0, 10.5], [0, PI / 2, 0]);
  b.add(ruinedWall(17, 5.4, 0.9, 42, 3.9, arcs), m.sandstone, [13.2, y0, 10.5], [0, PI / 2, 0]);
  const arcs2 = [-2.5, 2.5].map((x) => ({ x, w: 2.2, h: 3.2, y: 0, pointed: false }));
  b.add(ruinedWall(9, 5.0, 0.9, 43, 3.7, arcs2), m.sandstone, [-9, y0, 20]);
  b.add(ruinedWall(9, 5.0, 0.9, 44, 3.6, arcs2), m.sandstone, [9, y0, 20]);
  b.add(box(1.4, 6.0, 1.4), m.sandstone, [-3.6, y0 + 3.0, 20]);
  b.add(jaggedCylinder(0.7, 0.8, 4.6, 4, 1.8, 5, 0.2), m.sandstone, [3.6, y0 + 2.3, 20], [0, PI / 4, 0]);

  // fountain with ruined canopy
  b.add(cyl(2.6, 2.9, 1.1, 8), m.sandstone, [0, y0 + 0.55, 10]);
  b.add(cyl(2.35, 2.35, 0.06, 8), m.water, [0, y0 + 1.0, 10]);
  b.add(cyl(0.3, 0.42, 2.6, 8), m.sandstone, [0, y0 + 2.3, 10]);
  b.add(cyl(1.0, 0.5, 0.5, 10), m.sandstone, [0, y0 + 3.6, 10]);
  [[-2, -2], [2, -2], [2, 2], [-2, 2]].forEach(([dx, dz], i) => {
    const h = i === 0 ? 4.4 : i === 2 ? 2.1 : 3.2;
    b.add(jaggedCylinder(0.22, 0.26, h, 8, i === 0 ? 0 : 0.7, i + 12), m.sandstone, [dx, y0 + 1.1 + h / 2, 10 + dz]);
  });
  // plinth for the astrolabe + fallen glyph slab
  b.add(box(1.3, 1.0, 1.3), m.sandstone, [-5.2, y0 + 0.5, 6.8]);
  b.add(box(3.2, 2.4, 0.4), m.sandstone, [5.6, y0 + 1.2, 7.0], [-0.25, 0, 0]);

  scatterBlocks(b, m, rnd, 40, 0, 4, 6, 18, m.sandstone, 1.0);
  return {
    group: b.build(),
    relics: [{ id: "astrolabe", local: [-5.2, y0 + 1.0 + 0.8, 6.8] }],
    symbols: [{ id: "spiral", local: [5.6, 1.76, 7.24], yaw: 0, pitch: -0.25 }],
  };
}

/* ------------------------------------------------------------------ */
/*  BELL CHURCH - gothic nave with towers, rose window and apse        */
/* ------------------------------------------------------------------ */
export function buildChurch(m: Mats): Structure {
  const b = new Builder();
  const rnd = mulberry32(51);
  const y0 = 0.5;
  b.add(box(15.5, 0.9, 40), m.churchStone, [0, 0.05, -1]);
  const win = (xs: number[]) => xs.map((x) => ({ x, w: 1.8, h: 5.4, y: 3.2 }));

  // nave walls: tall intact stretch on one side of each wall, ragged on the other
  b.add(ruinedWall(12, 11.5, 0.9, 31, 9.8, win([-3, 3])), m.churchStone, [-5.5, y0, 8], [0, PI / 2, 0]);
  b.add(ruinedWall(16, 8, 0.9, 32, 2.4, [], 1.2), m.churchStone, [-5.5, y0, -6], [0, PI / 2, 0]);
  b.add(ruinedWall(12, 9, 0.9, 33, 3.0), m.churchStone, [5.5, y0, 8], [0, PI / 2, 0]);
  b.add(ruinedWall(16, 11.5, 0.9, 34, 9.8, win([-5, 0, 5])), m.churchStone, [5.5, y0, -6], [0, PI / 2, 0]);

  // west facade with portal + rose window
  const rose = new THREE.Path();
  rose.absarc(0, 10, 1.6, 0, PI * 2, false);
  b.add(ruinedWall(11, 15, 1.2, 35, 12.5, [{ x: 0, w: 3.6, h: 7, y: 0 }], 1.1, [rose]), m.churchStone, [0, y0, 14.2]);
  b.add(new THREE.TorusGeometry(1.6, 0.11, 6, 28), m.churchStone, [0, y0 + 10, 14.5]);
  b.add(new THREE.TorusGeometry(0.38, 0.08, 6, 14), m.churchStone, [0, y0 + 10, 14.5]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    b.add(box(0.1, 1.2, 0.14), m.churchStone, [Math.cos(a) * 1.0, y0 + 10 + Math.sin(a) * 1.0, 14.5], [0, 0, a - PI / 2]);
  }

  // towers
  const tx = 7.7;
  const tz = 12.6;
  b.add(jaggedCylinder(3.3, 3.4, 24, 4, 0, 0), m.churchStone, [-tx, y0 + 12, tz], [0, PI / 4, 0]);
  b.add(new THREE.ConeGeometry(3.6, 9, 4), m.darkStone, [-tx, y0 + 24 + 4.5, tz], [0, PI / 4, 0]);
  b.add(box(5.3, 0.5, 5.3), m.churchStone, [-tx, y0 + 16, tz]);
  b.add(box(5.3, 0.5, 5.3), m.churchStone, [-tx, y0 + 6, tz]);
  const face = (cx: number, cz: number, y: number, w: number, h: number, dist: number) => {
    ([[0, 1], [PI, -1], [PI / 2, 0], [-PI / 2, 0]] as [number, number][]).forEach(([ry], k) => {
      const dx = k === 2 ? dist : k === 3 ? -dist : 0;
      const dz = k === 0 ? dist : k === 1 ? -dist : 0;
      b.add(archPlate(w, h), m.void, [cx + dx, y, cz + dz], [0, ry, 0]);
    });
  };
  face(-tx, tz, y0 + 18.3, 1.5, 3.6, 2.43);
  face(-tx, tz, y0 + 9.5, 0.8, 2.6, 2.43);
  face(-tx, tz, y0 + 3, 0.8, 2.0, 2.43);
  b.add(jaggedCylinder(3.3, 3.4, 13, 4, 4.4, 7, 0.16), m.churchStone, [tx, y0 + 6.5, tz], [0, PI / 4, 0]);
  b.add(box(5.3, 0.5, 5.3), m.churchStone, [tx, y0 + 6, tz]);
  face(tx, tz, y0 + 9.5, 0.8, 2.6, 2.43);
  face(tx, tz, y0 + 3, 0.8, 2.0, 2.43);
  // cross atop the spire, and a fallen one
  b.add(box(0.26, 2.6, 0.26), m.gold, [-tx, y0 + 33.5 + 1.3, tz], [0, 0, 0.14]);
  b.add(box(1.5, 0.26, 0.26), m.gold, [-tx - 0.1, y0 + 33.5 + 2.1, tz], [0, 0, 0.14]);
  b.add(box(0.3, 3.0, 0.3), m.gold, [-2.5, 0.9, 22.5], [PI / 2, 0, 0.3]);
  b.add(box(1.6, 0.3, 0.3), m.gold, [-2.2, 0.95, 21.2], [0, 0.3, 0]);
  void win;

  // roof trusses, some broken
  const wood = m.wood;
  const truss = (z: number, left: boolean, right: boolean, tie: boolean) => {
    if (left) b.add(box(0.38, 0.5, 6.9), wood, [-2.75, 11.9, z], [0, 0, 0.65]);
    if (right) b.add(box(0.38, 0.5, 6.9), wood, [2.75, 11.9, z], [0, 0, -0.65]);
    if (tie) b.add(box(11, 0.4, 0.4), wood, [0, 9.9, z]);
  };
  truss(10, true, true, true);
  truss(4.5, true, false, false);
  truss(-2, true, true, true);
  truss(-8.5, false, true, false);
  b.add(box(0.36, 0.36, 8), wood, [0, 14.0, 7]);
  b.add(box(4.6, 0.3, 9), m.darkStone, [-3.5, 3.4, -5], [0, 0, 0.47]);

  // apse: half-hexagon of wall panels
  const Rv = 5.5;
  const verts: [number, number][] = [0, 1, 2, 3].map((k) => [Rv * Math.cos((k * PI) / 3), -14 - Rv * Math.sin((k * PI) / 3)]);
  for (let i = 0; i < 3; i++) {
    const [ax, az] = verts[i];
    const [bx, bz] = verts[i + 1];
    const rotY = -Math.atan2(bz - az, bx - ax);
    const mid: V3 = [(ax + bx) / 2, y0, (az + bz) / 2];
    if (i === 1) b.add(ruinedWall(5.6, 10, 0.9, 40 + i, 5.4), m.churchStone, mid, [0, rotY, 0]);
    else b.add(ruinedWall(5.6, 10, 0.9, 40 + i, 8.8, [{ x: 0, w: 1.5, h: 4.6, y: 3.2 }]), m.churchStone, mid, [0, rotY, 0]);
  }
  // altar + reredos
  b.add(box(3.6, 1.3, 1.6), m.churchStone, [0, y0 + 0.65, -12.4]);
  b.add(box(3.8, 0.2, 1.8), m.churchStone, [0, y0 + 1.4, -12.4]);
  b.add(box(3.6, 2.4, 0.4), m.churchStone, [0, y0 + 1.2 + 1.3, -13.7]);
  // pews
  for (let r = 0; r < 5; r++) {
    for (const sx of [-1, 1]) {
      const z = 10 - r * 2.5;
      const x = sx * 2.5;
      const fallen = (r * 3 + (sx > 0 ? 1 : 0)) % 4 === 0;
      if (fallen) {
        b.add(box(3.0, 0.5, 0.7), wood, [x + sx * 0.4, y0 + 0.45, z], [0.3, rnd() * 0.8, 1.2]);
        continue;
      }
      b.add(box(3.0, 0.5, 0.7), wood, [x, y0 + 0.45, z]);
      b.add(box(3.0, 0.9, 0.12), wood, [x, y0 + 1.0, z + 0.4]);
    }
  }
  // buttresses
  [[-6.5, -9, 8.5], [-6.5, 5, 8.5], [6.5, -9, 8.5], [6.5, 6.2, 4], [6.5, -2, 6]].forEach(([x, z, h]) => {
    b.add(jaggedCylinder(0.7, 0.8, h, 4, h < 8 ? 1.4 : 0, z, 0.1), m.churchStone, [x, y0 + h / 2, z], [0, PI / 4, 0]);
    if (h > 8) b.add(box(0.5, 0.5, 3.2), m.churchStone, [x * 0.92, y0 + h - 1.2, z], [0, 0, Math.sign(x) * 0.95]);
  });
  // fallen bell
  b.add(
    new THREE.LatheGeometry(
      [[0.9, 0], [0.8, 0.3], [0.55, 1.2], [0.35, 1.7], [0.25, 1.9]].map(([r, y]) => new THREE.Vector2(r * 1.2, y * 1.2)),
      14
    ),
    m.bronze,
    [6, 1.0, 20],
    [0.2, 0, PI / 2 - 0.2]
  );
  scatterBlocks(b, m, rnd, 40, 0, 4, 9, 22, m.churchStone, 1.1);
  return {
    group: b.build(),
    relics: [{ id: "chalice", local: [0, y0 + 1.5 + 0.55, -12.4] }],
    symbols: [{ id: "sun", local: [0, y0 + 3.5, -18.763 - 0.48], yaw: PI }],
  };
}

/** Columns lining the old avenue between plaza and church, plus a few statues. */
export function buildAvenue(m: Mats): THREE.Group {
  const b = new Builder();
  const rnd = mulberry32(88);
  for (let i = 0; i < 6; i++) {
    const z = -20 - i * 5.5;
    for (const sx of [-1, 1]) {
      const x = sx * 6.2;
      const st = (i + (sx > 0 ? 2 : 0)) % 4;
      b.add(box(1.6, 0.4, 1.6), m.marble, [x, 0.1, z]);
      const h = st === 0 ? 7.0 : st === 1 ? 3.2 + rnd() * 2 : st === 2 ? 5.6 : 1.4;
      b.add(jaggedCylinder(0.55, 0.66, h, 14, h < 7 ? 0.9 : 0, i + 3, (rnd() - 0.5) * 0.3, 14), m.marble, [x, 0.3 + h / 2, z]);
      if (h >= 7) {
        b.add(cyl(0.9, 0.58, 0.32, 14), m.marble, [x, 0.3 + h + 0.16, z]);
        b.add(box(1.6, 0.28, 1.6), m.marble, [x, 0.3 + h + 0.46, z]);
      }
    }
  }
  // fallen shafts across the path
  b.add(cyl(0.6, 0.62, 5, 14), m.marble, [3.4, 0.62, -26.5], [0.1, 0.6, PI / 2]);
  b.add(cyl(0.6, 0.62, 3.6, 14), m.marble, [-2.2, 0.62, -37.5], [0, -0.3, PI / 2]);
  addSmallStatue(b, m, [-10.5, 0, -16], 0.5, 0, 1.2);
  addSmallStatue(b, m, [10.5, 0, -16], -0.5, 2, 1.2);
  addSmallStatue(b, m, [-10, 0, -33], 0.2, 1, 1.2);
  // paving slabs
  for (let i = 0; i < 70; i++) {
    const z = -18 - rnd() * 32;
    const x = (rnd() - 0.5) * 9;
    b.add(box(1.8, 0.12, 1.8), m.darkStone, [x, 0.02, z], [0, rnd() * 0.4, 0]);
  }
  // amphora pedestal
  b.add(box(1.4, 0.7, 1.4), m.marble, [-3.2, 0.25, -18.5], [0, 0.4, 0]);
  return b.build();
}
