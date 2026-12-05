import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Builder, rockGeometry } from "./build";
import { fbm, mulberry32, smoothstep, lerp } from "./noise";
import { patchMaterial, UW } from "./uw";
import { CARVES, LAYOUT, CAVE_A, CAVE_B, caveFloorAt } from "./layout";

export interface Pad {
  x: number;
  z: number;
  r: number;
  y: number;
}

/** Flattened building plots / plaza (blended into the rolling seabed). */
export const PADS: Pad[] = [
  { x: 0, z: 0, r: 30, y: 0 }, // plaza
  { x: LAYOUT.temple.x, z: LAYOUT.temple.z, r: 24, y: 0 },
  { x: LAYOUT.mosque.x, z: LAYOUT.mosque.z, r: 25, y: 0 },
  { x: LAYOUT.church.x, z: LAYOUT.church.z, r: 24, y: 0 },
  { x: CAVE_A.x, z: CAVE_A.z, r: 17, y: 0 }, // cave mouths
  { x: CAVE_B.x, z: CAVE_B.z, r: 15, y: 0 },
  { x: 0, z: -22, r: 12, y: 0 }, // avenue
];

export const WORLD_RADIUS = 88;

export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const rolling = (fbm(x * 0.024 + 10, z * 0.024 + 10, 4) - 0.45) * 10;
  const ripple = (fbm(x * 0.2 + 3, z * 0.2 + 7, 2) - 0.42) * 0.45;
  const outer = smoothstep(58, 86, r);
  let h = rolling * (0.1 + 0.9 * outer) + ripple * (1 - outer * 0.4);
  // enclosing canyon walls
  h += Math.pow(smoothstep(74, 150, r), 1.5) * 64;
  // mounds around the outer ring for variety
  h += smoothstep(0.55, 0.85, fbm(x * 0.05 - 4, z * 0.05 + 9, 3)) * 6 * outer;
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    const w = 1 - smoothstep(p.r * 0.72, p.r * 1.25, d);
    if (w > 0) h = lerp(h, p.y + ripple * 0.1, w);
  }
  // trenches under the cave tunnels so the seabed never pokes through the floor
  for (const c of CARVES) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.r * 1.7) {
      const w = 1 - smoothstep(c.r * 0.95, c.r * 1.7, d);
      h = lerp(h, -0.6, w);
    }
  }
  return h;
}

/** lowest allowed camera height at (x,z): seabed, or the cave floor inside a tunnel */
export function floorAt(x: number, z: number): number {
  const c = caveFloorAt(x, z);
  return c !== null ? c : heightAt(x, z);
}

export function buildTerrain(segments: number): THREE.Mesh {
  const size = 340;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xa99a78);
  const sand2 = new THREE.Color(0x8c9078);
  const rock = new THREE.Color(0x5b6a70);
  const deep = new THREE.Color(0x2c4a58);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = nor.getY(i);
    const patch = fbm(x * 0.06 + 40, z * 0.06 - 20, 3);
    c.copy(sand).lerp(sand2, patch);
    const slope = 1 - smoothstep(0.55, 0.86, ny);
    c.lerp(rock, slope);
    c.lerp(deep, smoothstep(60, 110, Math.hypot(x, z)) * 0.6);
    c.multiplyScalar(0.85 + 0.3 * smoothstep(-1, 4, y) * 0.5);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), {
    tri: 0.22,
    triAmt: 0.9,
    moss: 0.0,
    caustic: 1.3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = "terrain";
  return mesh;
}

export const stoneMaterials = {
  rock: () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x66737a, roughness: 0.95 }), { tri: 0.32, moss: 0.65 }),
};

/** Boulders scattered over the seabed, denser toward the outer canyon. */
export function buildRocks(count: number, avoid: (x: number, z: number) => boolean): THREE.Group {
  const b = new Builder();
  const mat = stoneMaterials.rock();
  const rnd = mulberry32(2024);
  const variants = [0, 1, 2, 3, 4, 5].map((i) => rockGeometry(1, i + 1, 1, 0.75));
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < count * 20) {
    const a = rnd() * Math.PI * 2;
    const r = 8 + Math.pow(rnd(), 0.6) * 84;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (avoid(x, z)) continue;
    const s = (0.5 + Math.pow(rnd(), 2.2) * 3.4) * (1 + smoothstep(40, 85, r) * 1.8);
    const y = heightAt(x, z) - s * 0.18;
    b.add(variants[(rnd() * variants.length) | 0], mat, [x, y, z], [0, rnd() * 6.28, 0], [s * (0.8 + rnd() * 0.6), s, s * (0.8 + rnd() * 0.6)]);
    placed++;
  }
  variants.forEach((g) => g.dispose());
  return b.build(true, true);
}

function makeKelpBlade(h: number, w: number, tilt: number, rotY: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 1, 10);
  g.translate(0, h / 2, 0);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / h;
    pos.setX(i, pos.getX(i) * Math.pow(Math.max(0.025, 1 - t), 0.7) * (0.85 + 0.15 * Math.sin(t * 32)));
    pos.setZ(i, pos.getZ(i) + Math.sin(t * 3.0) * 0.25 + tilt * t * t);
    col[i * 3] = lerp(0.035, 0.12, t);
    col[i * 3 + 1] = lerp(0.12, 0.28, t);
    col[i * 3 + 2] = lerp(0.09, 0.18, t);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.rotateY(rotY);
  return g;
}

/** Swaying kelp forest, animated entirely on the GPU. */
export function buildKelp(count: number, avoid: (x: number, z: number) => boolean): THREE.InstancedMesh {
  const blades = [makeKelpBlade(5, 0.35, 0.8, 0), makeKelpBlade(4, 0.3, -0.6, 1.2), makeKelpBlade(6, 0.4, 0.5, 2.3)];
  const geo = mergeGeometries(blades)!;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = UW.uTime;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float kh = clamp( position.y / 7.0, 0.0, 1.5 );
        float kph = 0.0;
        #ifdef USE_INSTANCING
          kph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.51;
        #endif
        transformed.x += sin( uTime * 0.9 + kph + position.y * 0.45 ) * 0.6 * kh * kh;
        transformed.z += cos( uTime * 0.7 + kph * 1.3 + position.y * 0.35 ) * 0.45 * kh * kh;`
      );
  };
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const rnd = mulberry32(555);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < count * 40) {
    // clustered: pick a few cluster centres via noise
    const a = rnd() * Math.PI * 2;
    const r = 10 + Math.sqrt(rnd()) * 78;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (avoid(x, z)) continue;
    if (fbm(x * 0.09 + 3, z * 0.09 - 8, 3) < 0.5) continue;
    const y = heightAt(x, z) - 0.15;
    e.set(0, rnd() * 6.28, 0);
    q.setFromEuler(e);
    p.set(x, y, z);
    const k = 0.7 + rnd() * 0.9;
    s.set(k, k * (0.8 + rnd() * 0.6), k);
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    c.setHSL(0.27 + rnd() * 0.1, 0.55, 0.55 + rnd() * 0.2);
    mesh.setColorAt(placed, c);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}
