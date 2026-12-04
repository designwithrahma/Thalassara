import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { HaloField } from "./halos";
import { clamp, mulberry32, smoothstep } from "./noise";
import { heightAt } from "./terrain";
import { UW } from "./uw";

type Geo = THREE.BufferGeometry;

/* ------------------------------------------------------------------ */
/*  FISH                                                               */
/* ------------------------------------------------------------------ */

function tri(a: number[], b: number[], c: number[]): Geo {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(6), 2));
  g.computeVertexNormals();
  return g;
}

function fishGeometry(): Geo {
  const body = new THREE.SphereGeometry(0.5, 10, 7).toNonIndexed();
  body.scale(0.3, 0.46, 1.0);
  const parts: Geo[] = [
    body,
    tri([0, 0, -0.4], [0, 0.36, -0.98], [0, 0.04, -0.82]),
    tri([0, 0, -0.4], [0, -0.04, -0.82], [0, -0.36, -0.98]),
    tri([0, 0.2, 0.25], [0, 0.55, -0.1], [0, 0.22, -0.3]),
    tri([0.12, -0.05, 0.2], [0.42, -0.2, -0.05], [0.12, -0.1, -0.05]),
    tri([-0.12, -0.05, 0.2], [-0.12, -0.1, -0.05], [-0.42, -0.2, -0.05]),
  ];
  for (const p of parts) for (const n of Object.keys(p.attributes)) if (!["position", "normal", "uv"].includes(n)) p.deleteAttribute(n);
  return mergeGeometries(parts)!;
}

function fishMaterial(emissive = 0x000000, ei = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.4, side: THREE.DoubleSide, emissive, emissiveIntensity: ei });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = UW.uTime;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aPh;\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float wz = smoothstep( 0.2, -0.95, position.z );
        transformed.x += sin( uTime * 9.0 + aPh * 6.2831 + position.z * 4.5 ) * 0.17 * wz;`
      );
  };
  return m;
}

export interface SchoolCfg {
  count: number;
  colors: number[];
  size: number;
  spread: number;
  radius: number;
  cx: number;
  cz: number;
  y0: number;
  ay: number;
  speed: number;
  neon?: boolean;
  seed: number;
}

interface Fish {
  off: THREE.Vector3;
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  yaw: number;
  pitch: number;
  ph: number;
  sc: number;
}

class School {
  mesh: THREE.InstancedMesh;
  fish: Fish[] = [];
  center = new THREE.Vector3();
  vel = new THREE.Vector3();
  yaw = 0;
  fear = 0;
  fearOrigin = new THREE.Vector3();
  attractT = 0;
  attractPos = new THREE.Vector3();
  p1: number;
  p2: number;
  py: number;
  w1: number;
  w2: number;
  wy: number;
  ax: number;
  az: number;

  constructor(readonly cfg: SchoolCfg, geo: Geo, mat: THREE.Material) {
    const rnd = mulberry32(cfg.seed);
    const g = geo.clone();
    const ph = new Float32Array(cfg.count);
    this.mesh = new THREE.InstancedMesh(g, mat, cfg.count);
    const col = new THREE.Color();
    for (let i = 0; i < cfg.count; i++) {
      const off = new THREE.Vector3((rnd() - 0.5) * 2, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 2.6).multiplyScalar(cfg.spread);
      ph[i] = rnd();
      this.fish.push({ off, pos: new THREE.Vector3(), prev: new THREE.Vector3(), yaw: 0, pitch: 0, ph: ph[i], sc: cfg.size * (0.8 + rnd() * 0.4) });
      col.set(cfg.colors[(rnd() * cfg.colors.length) | 0]);
      col.offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
      this.mesh.setColorAt(i, col);
    }
    g.setAttribute("aPh", new THREE.InstancedBufferAttribute(ph, 1));
    this.mesh.frustumCulled = false;
    this.p1 = rnd() * 6.28;
    this.p2 = rnd() * 6.28;
    this.py = rnd() * 6.28;
    this.w1 = cfg.speed * (0.8 + rnd() * 0.4);
    this.w2 = cfg.speed * (1.15 + rnd() * 0.4) * (rnd() < 0.5 ? -1 : 1);
    this.wy = cfg.speed * 1.7;
    this.ax = cfg.radius * (0.8 + rnd() * 0.5);
    this.az = cfg.radius * (0.8 + rnd() * 0.5);
    this.pathPos(0, this.center);
    this.fish.forEach((f) => {
      f.pos.copy(this.center).add(f.off);
      f.prev.copy(f.pos);
    });
  }

  pathPos(t: number, out: THREE.Vector3) {
    const c = this.cfg;
    out.set(c.cx + this.ax * Math.cos(this.w1 * t + this.p1), 0, c.cz + this.az * Math.sin(this.w2 * t + this.p2));
    const floor = heightAt(out.x, out.z) + 1.6;
    out.y = Math.max(floor, c.y0 + c.ay * Math.sin(this.wy * t + this.py));
    return out;
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _t = new THREE.Vector3();
const _target = new THREE.Vector3();

export class FishSystem {
  readonly group = new THREE.Group();
  readonly schools: School[] = [];

  constructor(scale = 1) {
    const geo = fishGeometry();
    const matA = fishMaterial();
    const matN = fishMaterial(0x1fc8ff, 0.7);
    const cfgs: SchoolCfg[] = [
      { count: 60, colors: [0xcfe3ee, 0xbcd5e6, 0xe3eef5], size: 0.55, spread: 1.7, radius: 30, cx: 0, cz: 6, y0: 8, ay: 2.5, speed: 0.11, seed: 1 },
      { count: 48, colors: [0xffa42b, 0xff8a1f, 0xffc04a], size: 0.62, spread: 1.5, radius: 26, cx: 30, cz: 28, y0: 5, ay: 1.8, speed: 0.14, seed: 2 },
      { count: 46, colors: [0x39dcff, 0x6af0ff, 0x9a7bff], size: 0.42, spread: 1.4, radius: 26, cx: -28, cz: 24, y0: 6, ay: 2.2, speed: 0.16, neon: true, seed: 3 },
      { count: 14, colors: [0x6f8aa3, 0x7f93a0, 0x5d7488], size: 1.5, spread: 3.2, radius: 38, cx: 0, cz: -18, y0: 11, ay: 3, speed: 0.07, seed: 4 },
      { count: 36, colors: [0x3b86ff, 0xffd23a, 0xffe36a], size: 0.5, spread: 1.4, radius: 24, cx: 6, cz: -34, y0: 7, ay: 2.4, speed: 0.13, seed: 5 },
    ];
    cfgs.forEach((c) => {
      const cc = { ...c, count: Math.max(8, Math.floor(c.count * scale)) };
      const s = new School(cc, geo, c.neon ? matN : matA);
      this.schools.push(s);
      this.group.add(s.mesh);
    });
  }

  scatter(p: THREE.Vector3, strength = 1, radius = 38) {
    for (const s of this.schools) {
      if (s.center.distanceTo(p) < radius + s.cfg.spread * 2) {
        s.fear = Math.max(s.fear, strength);
        s.fearOrigin.copy(p);
      }
    }
  }

  attract(p: THREE.Vector3, seconds = 8, radius = 60) {
    for (const s of this.schools) {
      if (s.center.distanceTo(p) < radius && s.cfg.size < 1) {
        s.attractT = seconds;
        s.attractPos.copy(p);
      }
    }
  }

  update(dt: number, t: number, cam: THREE.Vector3) {
    for (const s of this.schools) {
      // path or attractor
      s.pathPos(t, _target);
      if (s.attractT > 0) {
        s.attractT -= dt;
        const a = Math.cos(t * 0.7 + s.p1) * 7.5;
        const b = Math.sin(t * 0.7 + s.p1) * 7.5;
        _target.set(s.attractPos.x + a, s.attractPos.y + 2.8 + Math.sin(t * 0.6) * 0.8, s.attractPos.z + b);
      }
      const k = Math.min(1, dt * (s.attractT > 0 ? 1.4 : 0.9));
      _v.copy(s.center);
      s.center.lerp(_target, k);
      _v.copy(s.center).sub(_v).divideScalar(Math.max(dt, 1e-4));
      s.vel.lerp(_v, Math.min(1, dt * 2));
      if (s.vel.lengthSq() > 0.02) {
        const ty = Math.atan2(s.vel.x, s.vel.z);
        let d = ty - s.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        s.yaw += d * Math.min(1, dt * 2.5);
      }
      s.fear = Math.max(0, s.fear - dt * 0.35);
      const cy = Math.cos(s.yaw);
      const sy = Math.sin(s.yaw);
      const fearK = smoothstep(0, 1, s.fear);

      for (let i = 0; i < s.fish.length; i++) {
        const f = s.fish[i];
        // offset rotated by school heading
        const ox = f.off.x * cy + f.off.z * sy;
        const oz = -f.off.x * sy + f.off.z * cy;
        const wob = Math.sin(t * 0.8 + f.ph * 12) * 0.35;
        _t.set(s.center.x + ox * (1 + fearK * 2.2) + wob, s.center.y + f.off.y * (1 + fearK) + Math.sin(t * 0.6 + f.ph * 9) * 0.3, s.center.z + oz * (1 + fearK * 2.2) + wob * 0.6);
        if (fearK > 0.01) {
          _v.set(_t.x - s.fearOrigin.x, _t.y - s.fearOrigin.y, _t.z - s.fearOrigin.z);
          const l = _v.length() || 1;
          _t.addScaledVector(_v, (fearK * 7) / l);
        }
        // avoid the camera
        _v.set(f.pos.x - cam.x, f.pos.y - cam.y, f.pos.z - cam.z);
        const dc = _v.length();
        if (dc < 4.5 && dc > 0.01) _t.addScaledVector(_v, ((4.5 - dc) * 1.4) / dc);
        const floor = heightAt(_t.x, _t.z) + 0.6;
        if (_t.y < floor) _t.y = floor;
        f.prev.copy(f.pos);
        f.pos.lerp(_t, Math.min(1, dt * (3.2 + fearK * 3)));
        _v.copy(f.pos).sub(f.prev);
        const sp = _v.length() / Math.max(dt, 1e-4);
        if (sp > 0.25) {
          const ty = Math.atan2(_v.x, _v.z);
          let d = ty - f.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          f.yaw += d * Math.min(1, dt * 7);
          const tp = -Math.asin(clamp(_v.y / (_v.length() || 1), -1, 1));
          f.pitch += (tp - f.pitch) * Math.min(1, dt * 5);
        }
        _e.set(f.pitch, f.yaw, 0, "YXZ");
        _q.setFromEuler(_e);
        _s.setScalar(f.sc);
        _m.compose(f.pos, _q, _s);
        s.mesh.setMatrixAt(i, _m);
      }
      s.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.schools.forEach((s) => s.mesh.geometry.dispose());
  }
}

/* ------------------------------------------------------------------ */
/*  JELLYFISH                                                          */
/* ------------------------------------------------------------------ */

export class Jelly {
  readonly group = new THREE.Group();
  readonly hit: THREE.Mesh;
  base = new THREE.Vector3();
  excite = 0;
  halo = -1;
  glowCol: THREE.Color;
  bellMat: THREE.ShaderMaterial;
  tentMat: THREE.ShaderMaterial;
  bell: THREE.Mesh;
  phase: number;
  size: number;
  lift = 0;

  constructor(color: number, size: number, phase: number, fog: number) {
    this.phase = phase;
    this.size = size;
    this.glowCol = new THREE.Color(color);
    const uniforms = () => ({ uColor: { value: this.glowCol }, uGlow: { value: 1 }, uTime: UW.uTime, uFog: { value: fog }, uPh: { value: phase } });
    this.bellMat = new THREE.ShaderMaterial({
      uniforms: uniforms(),
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
        void main(){
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          vD = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uGlow; uniform float uFog; uniform float uTime; uniform float uPh;
        varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
        void main(){
          float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7);
          float ribs = 0.82 + 0.18 * sin(vUv.x * 62.0 + uTime * 0.6 + uPh);
          float core = smoothstep(0.9, 0.0, vUv.y) * 0.22;
          vec3 col = uColor * (0.28 + f * 1.5 + core) * ribs;
          float a = (0.12 + 0.62 * f + core * 0.5) * uGlow * exp(-pow(vD * uFog, 2.0));
          gl_FragColor = vec4(col * uGlow, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const bellGeo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    bellGeo.scale(1, 0.78, 1);
    this.bell = new THREE.Mesh(bellGeo, this.bellMat);
    this.group.add(this.bell);

    // tentacles
    const pts: number[] = [];
    const ts: number[] = [];
    const N = 16;
    const S = 12;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = i % 2 ? 0.8 : 0.45;
      const len = 1.8 + (i % 3) * 0.7;
      for (let k = 0; k < S; k++) {
        const t0 = k / S;
        const t1 = (k + 1) / S;
        pts.push(Math.cos(a) * r, -0.05 - t0 * len, Math.sin(a) * r, Math.cos(a) * r, -0.05 - t1 * len, Math.sin(a) * r);
        ts.push(t0, t1);
      }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3));
    tg.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(ts), 1));
    this.tentMat = new THREE.ShaderMaterial({
      uniforms: uniforms(),
      vertexShader: /* glsl */ `
        attribute float aT; uniform float uTime; uniform float uPh; varying float vT; varying float vD;
        void main(){
          vT = aT;
          vec3 p = position;
          p.x += sin(uTime * 1.6 + aT * 7.0 + uPh + position.z * 3.0) * 0.16 * aT;
          p.z += cos(uTime * 1.3 + aT * 6.0 + uPh * 1.7 + position.x * 3.0) * 0.16 * aT;
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          vD = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uGlow; uniform float uFog; varying float vT; varying float vD;
        void main(){
          float a = (1.0 - vT) * 0.7 * uGlow * exp(-pow(vD * uFog, 2.0));
          gl_FragColor = vec4(uColor * (1.0 + (1.0 - vT)) * uGlow, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const tent = new THREE.LineSegments(tg, this.tentMat);
    this.group.add(tent);
    this.group.scale.setScalar(size);
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.hit.scale.setScalar(size * 2.1);
    this.hit.userData.jelly = this;
  }
}

export class JellySystem {
  readonly group = new THREE.Group();
  readonly jellies: Jelly[] = [];

  constructor(private halo: HaloField, fog: number, count = 9) {
    const rnd = mulberry32(99);
    const colors = [0x39e5ff, 0xff4fd8, 0xa78bff, 0x6dffb0, 0x4da6ff, 0xff8f5a];
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 8 + rnd() * 48;
      const j = new Jelly(colors[i % colors.length], 0.9 + rnd() * 1.3, rnd() * 6.28, fog);
      j.base.set(Math.cos(a) * r, 6 + rnd() * 9, Math.sin(a) * r);
      j.halo = this.halo.add(j.base.x, j.base.y, j.base.z, j.glowCol, j.size * 5, 0.3);
      this.group.add(j.group);
      this.group.add(j.hit);
      this.jellies.push(j);
    }
  }

  nudge(p: THREE.Vector3, radius = 25) {
    for (const j of this.jellies) if (j.group.position.distanceTo(p) < radius) j.excite = Math.max(j.excite, 1);
  }

  update(dt: number, t: number, cam: THREE.Vector3) {
    for (const j of this.jellies) {
      const near = clamp(1 - j.group.position.distanceTo(cam) / 9, 0, 1) * 0.5;
      j.excite = Math.max(near, j.excite - dt * 0.28);
      j.lift += ((j.excite > 0.6 ? 3.5 : 0) - j.lift) * Math.min(1, dt * 0.8);
      const ph = j.phase;
      const rate = 2.1 + j.excite * 2.6;
      const pulse = Math.sin(t * rate + ph);
      const x = j.base.x + Math.sin(t * 0.2 + ph) * 3;
      const z = j.base.z + Math.cos(t * 0.17 + ph) * 3;
      const y = j.base.y + Math.sin(t * 0.33 + ph * 2) * 1.8 + j.lift + pulse * 0.12 * j.size;
      const floor = heightAt(x, z) + 2.5;
      j.group.position.set(x, Math.max(y, floor), z);
      j.hit.position.copy(j.group.position);
      j.group.rotation.y = t * 0.15 + ph;
      const s = j.size;
      j.group.scale.set(s * (1 - 0.1 * pulse), s * (1 + 0.16 * pulse), s * (1 - 0.1 * pulse));
      const g = 0.85 + j.excite * 1.1;
      j.bellMat.uniforms.uGlow.value = g;
      j.tentMat.uniforms.uGlow.value = g;
      this.halo.setPos(j.halo, x, j.group.position.y, z);
      this.halo.set(j.halo, s * (4.5 + j.excite * 4), 0.16 + j.excite * 0.35);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  MANTA RAYS                                                         */
/* ------------------------------------------------------------------ */

class Manta {
  readonly group = new THREE.Group();
  private geo: Geo;
  private U = 26;
  private V = 14;
  private pos: Float32Array;
  private uv: [number, number][] = [];
  private cx = 0;
  private cz = 0;
  attract = 0;
  attractPos = new THREE.Vector3();
  center = new THREE.Vector3();
  private p: number;
  private w: number;
  private r: number;
  private y0: number;
  private frame = 0;
  private tmp = new THREE.Vector3();
  private look = new THREE.Vector3();
  private body: THREE.Mesh;

  constructor(scale: number, seed: number, mat: THREE.Material) {
    const rnd = mulberry32(seed);
    this.p = rnd() * 6.28;
    this.w = (0.035 + rnd() * 0.02) * (rnd() < 0.5 ? -1 : 1);
    this.r = 30 + rnd() * 20;
    this.y0 = 16 + rnd() * 6;
    const { U, V } = this;
    this.pos = new Float32Array((U + 1) * (V + 1) * 3);
    const idx: number[] = [];
    for (let iv = 0; iv <= V; iv++) {
      for (let iu = 0; iu <= U; iu++) {
        this.uv.push([(iu / U) * 2 - 1, (iv / V) * 2 - 1]);
      }
    }
    for (let iv = 0; iv < V; iv++) {
      for (let iu = 0; iu < U; iu++) {
        const a = iv * (U + 1) + iu;
        idx.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
      }
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(idx);
    this.shape(0);
    this.body = new THREE.Mesh(this.geo, mat);
    this.body.frustumCulled = false;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 3.6, 5), mat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -3.2;
    this.group.add(this.body, tail);
    this.group.scale.setScalar(scale);
  }

  private shape(t: number) {
    const S = 3.3;
    const L = 2.3;
    for (let i = 0; i < this.uv.length; i++) {
      const [u, v] = this.uv[i];
      const au = Math.abs(u);
      const av = Math.abs(v);
      const f = 1 - Math.pow(av, 1.6);
      const x = u * S * f;
      const z = v * L - au * 1.0 * (1 - av * 0.3);
      const bulge = (1 - Math.pow(au, 1.4)) * (1 - Math.pow(av, 1.5)) * 0.5;
      const flap = Math.sin(t * 1.9 - au * 2.3) * au * au * 0.95 * (1 - av * 0.4);
      this.pos[i * 3] = x;
      this.pos[i * 3 + 1] = bulge + flap;
      this.pos[i * 3 + 2] = z;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if ((this.frame++ & 1) === 0) this.geo.computeVertexNormals();
  }

  private at(t: number, out: THREE.Vector3) {
    const k = this.attract > 0 ? smoothstep(0, 3, Math.min(this.attract, 3)) : 0;
    const cx = this.cx + (this.attractPos.x * 0.7 - this.cx) * k;
    const cz = this.cz + (this.attractPos.z * 0.7 - this.cz) * k;
    const rr = this.r * (1 - 0.35 * k);
    out.set(cx + Math.cos(this.w * t + this.p) * rr, this.y0 + Math.sin(t * 0.09 + this.p) * 2.5 + k * -2, cz + Math.sin(this.w * t + this.p) * rr);
    return out;
  }

  update(dt: number, t: number) {
    if (this.attract > 0) this.attract -= dt;
    this.at(t, this.center);
    this.group.position.copy(this.center);
    this.at(t + 0.6, this.look);
    this.group.lookAt(this.look);
    this.body.rotation.z = (this.w > 0 ? -1 : 1) * 0.22;
    this.shape(t + this.p);
    void this.tmp;
  }
}

export class MantaSystem {
  readonly group = new THREE.Group();
  private mantas: Manta[] = [];
  constructor() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x4a6479, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x0a1a26, emissiveIntensity: 0.6 });
    [3.4, 2.5].forEach((s, i) => {
      const m = new Manta(s, 10 + i * 7, mat);
      this.mantas.push(m);
      this.group.add(m.group);
    });
  }
  attract(p: THREE.Vector3, seconds = 14) {
    this.mantas.forEach((m) => {
      m.attract = seconds;
      m.attractPos.copy(p);
    });
  }
  update(dt: number, t: number) {
    this.mantas.forEach((m) => m.update(dt, t));
  }
}
