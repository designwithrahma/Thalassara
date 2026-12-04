import * as THREE from "three";
import { smoothstep } from "./noise";
import type { V3 } from "./build";

/** Where everything lives. +Z local of each structure faces the central plaza. */
export const LAYOUT = {
  temple: { x: -44, z: 2 },
  mosque: { x: 46, z: 0 },
  church: { x: 0, z: -52 },
  colossus: { x: 0, z: -4 },
  sentinel: { x: 23, z: 22 },
  caveA: { x: -48, z: -42 },
  caveB: { x: 52, z: -36 },
  reefs: [
    { x: 36, z: 36, r: 15, n: 74 },
    { x: -33, z: 31, r: 14, n: 64 },
    { x: 25, z: -30, r: 10, n: 34 },
    { x: -8, z: 37, r: 8, n: 36 },
  ],
  clam: { x: -33, z: 31 },
};

/** yaw that makes local +Z face the plaza centre */
export const facing = (x: number, z: number) => Math.atan2(-x, -z);

export interface CaveCfg {
  id: "A" | "B";
  x: number;
  z: number;
  yaw: number;
  path: V3[];
  radius: (t: number) => number;
  vault: boolean;
  floor: number;
  centerY: number;
}

export const CAVE_A: CaveCfg = {
  id: "A",
  x: LAYOUT.caveA.x,
  z: LAYOUT.caveA.z,
  yaw: facing(LAYOUT.caveA.x, LAYOUT.caveA.z),
  path: [
    [0, 3, 6],
    [0, 3, -2],
    [-1, 3, -9],
    [-3, 3, -16],
    [-4, 3, -23],
    [-3, 3, -30],
    [-1, 3, -37],
  ],
  radius: (t) => 4.2 * (1 + 0.4 * (1 - smoothstep(0, 0.12, t))) + 3.4 * smoothstep(0.76, 0.9, t),
  vault: true,
  floor: 0.12,
  centerY: 3,
};

export const CAVE_B: CaveCfg = {
  id: "B",
  x: LAYOUT.caveB.x,
  z: LAYOUT.caveB.z,
  yaw: facing(LAYOUT.caveB.x, LAYOUT.caveB.z),
  path: [
    [0, 3, 5],
    [0, 3, -2],
    [2, 3, -9],
    [4, 3, -16],
    [3, 3, -23],
    [0, 3, -29],
  ],
  radius: (t) => 3.6 * (1 + 0.45 * (1 - smoothstep(0, 0.14, t))) + 1.9 * smoothstep(0.7, 0.88, t),
  vault: false,
  floor: 0.12,
  centerY: 3,
};

export const CAVES = [CAVE_A, CAVE_B];

export function caveToWorld(c: CaveCfg, p: V3): V3 {
  const cs = Math.cos(c.yaw);
  const sn = Math.sin(c.yaw);
  return [c.x + p[0] * cs + p[2] * sn, p[1], c.z - p[0] * sn + p[2] * cs];
}

export interface CarveSample {
  x: number;
  z: number;
  r: number;
  cave: CaveCfg;
  y: number;
}

/** Dense world-space samples of each tunnel, used to carve the terrain and clamp the camera. */
export const CARVES: CarveSample[] = (() => {
  const out: CarveSample[] = [];
  for (const c of CAVES) {
    const curve = new THREE.CatmullRomCurve3(c.path.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.5);
    const n = 60;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = curve.getPointAt(t);
      const w = caveToWorld(c, [p.x, p.y, p.z]);
      out.push({ x: w[0], z: w[2], r: c.radius(t), cave: c, y: p.y });
    }
  }
  return out;
})();

/** returns the cave floor height if (x,z) is horizontally inside a tunnel, else null */
export function caveFloorAt(x: number, z: number): number | null {
  for (const s of CARVES) {
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz < s.r * s.r * 0.7) return s.cave.floor;
  }
  return null;
}
