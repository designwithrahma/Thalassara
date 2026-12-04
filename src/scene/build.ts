import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm3, lerp, mulberry32, vnoise } from "./noise";

export type V3 = [number, number, number];

/**
 * Collects many primitive meshes and merges them per-material into a few draw calls.
 * Everything is built in local space; position the returned Group afterwards.
 */
export class Builder {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private parent = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];

  /** Everything added inside `fn` is transformed by pos/rot/scale (nestable). */
  with(pos: V3, rot: V3, fn: () => void, scale: V3 | number = 1): this {
    const sc = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(scale[0], scale[1], scale[2]);
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(pos[0], pos[1], pos[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
      sc
    );
    this.stack.push(this.parent.clone());
    this.parent.multiply(local);
    fn();
    this.parent.copy(this.stack.pop()!);
    return this;
  }

  add(geo: THREE.BufferGeometry, mat: THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 | number = 1): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    this.e.set(rot[0], rot[1], rot[2]);
    this.q.setFromEuler(this.e);
    this.p.set(pos[0], pos[1], pos[2]);
    if (typeof scale === "number") this.s.set(scale, scale, scale);
    else this.s.set(scale[0], scale[1], scale[2]);
    this.m.compose(this.p, this.q, this.s);
    this.m.premultiply(this.parent);
    g.applyMatrix4(this.m);
    let list = this.buckets.get(mat);
    if (!list) this.buckets.set(mat, (list = []));
    list.push(g);
    geo.dispose();
    return this;
  }

  build(cast = true, receive = true): THREE.Group {
    const group = new THREE.Group();
    this.buckets.forEach((geos, mat) => {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) return;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast && !(mat as THREE.Material & { userData: { noShadow?: boolean } }).userData.noShadow;
      mesh.receiveShadow = receive;
      group.add(mesh);
    });
    this.buckets.clear();
    return group;
  }
}

/** Cylinder with a broken, slanted, jagged top (for snapped columns, towers, minarets). */
export function jaggedCylinder(rTop: number, rBot: number, h: number, seg: number, jag: number, seed: number, slant = 0, flutes = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (flutes > 0) {
      const a = Math.atan2(z, x);
      const f = 1 - 0.05 * Math.abs(Math.sin(a * flutes * 0.5));
      pos.setX(i, x * f);
      pos.setZ(i, z * f);
    }
    if (jag > 0 && y > h / 2 - 1e-4) {
      y += (vnoise(x * 1.7 + seed * 9.1, z * 1.7 + seed * 3.3) - 0.5) * jag + slant * x;
      pos.setY(i, y);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Displaced icosahedron: faceted boulder. */
export function rockGeometry(radius: number, seed: number, detail = 2, squash = 0.7): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm3(v.x * 0.9 / radius + seed * 7.7, v.y * 0.9 / radius + seed * 2.1, v.z * 0.9 / radius + seed * 5.3, 3);
    const k = 0.62 + n * 0.85;
    pos.setXYZ(i, v.x * k, v.y * k * squash, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Add a pointed (gothic) or round arch outline as a hole/path on a Shape. */
export function archPath(path: THREE.Path, cx: number, y0: number, w: number, h: number, pointed = true) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  path.moveTo(x0, y0);
  if (pointed) {
    path.lineTo(x0, y0 + h * 0.58);
    path.quadraticCurveTo(x0, y0 + h * 0.92, cx, y0 + h);
    path.quadraticCurveTo(x1, y0 + h * 0.92, x1, y0 + h * 0.58);
  } else {
    const r = w / 2;
    path.lineTo(x0, y0 + h - r);
    path.absarc(cx, y0 + h - r, r, Math.PI, 0, true);
  }
  path.lineTo(x1, y0);
  path.lineTo(x0, y0);
}

export interface ArchSpec {
  x: number;
  w: number;
  h: number;
  y?: number;
  pointed?: boolean;
}

/**
 * Wall slab centred on x, standing on y=0, extruded through z.
 * `minH` < `h` produces a ragged, partially collapsed top edge.
 */
export function ruinedWall(w: number, h: number, depth: number, seed: number, minH = h, arches: ArchSpec[] = [], step = 1.1, extraHoles: THREE.Path[] = []): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const rnd = mulberry32(seed * 131 + 7);
  const n = Math.max(2, Math.round(w / step));
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  const tops: [number, number][] = [];
  for (let k = n; k >= 0; k--) {
    const x = -w / 2 + (k / n) * w;
    const t = vnoise(k * 0.6 + seed * 11.3, seed * 2.7);
    const hh = minH >= h ? h : lerp(minH, h, Math.pow(t, 0.85));
    const xj = k === 0 || k === n ? x : x + (rnd() - 0.5) * step * 0.5;
    tops.push([xj, hh]);
  }
  tops.forEach(([x, y], i) => {
    if (i === 0) s.lineTo(x, y);
    else {
      // stair-step so the edge looks chipped
      const prev = tops[i - 1];
      if (minH < h) s.lineTo(prev[0] + (x - prev[0]) * 0.5, prev[1]);
      s.lineTo(x, y);
    }
  });
  s.lineTo(-w / 2, 0);
  for (const a of arches) {
    const hole = new THREE.Path();
    archPath(hole, a.x, a.y ?? 0, a.w, a.h, a.pointed ?? true);
    s.holes.push(hole);
  }
  extraHoles.forEach((hp) => s.holes.push(hp));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Flat arch shaped plate (for window insets and doorways). */
export function archPlate(w: number, h: number, pointed = true): THREE.BufferGeometry {
  const s = new THREE.Shape();
  archPath(s, 0, 0, w, h, pointed);
  return new THREE.ShapeGeometry(s, 8);
}

export function tubeLike(points: THREE.Vector3[]) {
  return new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5);
}
