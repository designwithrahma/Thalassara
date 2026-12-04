import * as THREE from "three";
import { HaloField } from "./halos";
import { mulberry32 } from "./noise";
import { UW } from "./uw";

export const FOG_COLOR = 0x0b4558;
export const FOG_DENSITY = 0.0135;
/** direction the sunlight travels (downwards, slightly slanted) */
export const SUN_DIR = new THREE.Vector3(-0.28, -1, -0.18).normalize();

/* ---------------------------------- sky ---------------------------------- */
export function buildSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(300, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: UW.uTime,
      uHorizon: { value: new THREE.Color(FOG_COLOR) },
      uTop: { value: new THREE.Color(0x3fc4cf) },
      uSun: { value: SUN_DIR.clone().negate() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uHorizon; uniform vec3 uTop; uniform vec3 uSun;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uTop, smoothstep(-0.05, 0.95, h) * 0.9);
        col = mix(col, uHorizon * 0.5, smoothstep(0.0, -0.7, h));
        float g = smoothstep(0.35, 1.0, h);
        vec2 sp = d.xz / max(h, 0.12);
        float rip = sin(sp.x * 2.6 + uTime * 0.35) * sin(sp.y * 2.9 - uTime * 0.27) + 0.5 * sin(sp.x * 5.1 - uTime * 0.5 + sp.y * 3.0);
        col += g * (0.16 + 0.12 * rip) * vec3(0.55, 0.95, 1.0);
        float sun = pow(max(dot(d, uSun), 0.0), 18.0);
        col += sun * vec3(0.55, 0.9, 0.85) * 0.65;
        gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------ light shafts ------------------------------ */
export function buildLightRays(count: number): { group: THREE.Group; mats: THREE.ShaderMaterial[] } {
  const group = new THREE.Group();
  const mats: THREE.ShaderMaterial[] = [];
  const rnd = mulberry32(777);
  const axis = SUN_DIR.clone().negate();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const H = 90;
  for (let i = 0; i < count; i++) {
    const rTop = 5 + rnd() * 6;
    const rBot = 1.2 + rnd() * 2.2;
    const geo = new THREE.CylinderGeometry(rTop, rBot, H, 20, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: UW.uTime,
        uColor: { value: new THREE.Color(0.55, 0.92, 1.0) },
        uIntensity: { value: 0.2 + rnd() * 0.16 },
        uPh: { value: rnd() * 6.28 },
        uFog: { value: FOG_DENSITY },
      },
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
        void main(){
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          vD = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; uniform float uIntensity; uniform float uPh; uniform float uFog;
        varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
        void main(){
          float fres = abs(dot(normalize(vN), normalize(vV)));
          float edge = pow(fres, 1.7);
          float along = vUv.y;
          float fadeY = smoothstep(0.0, 0.4, along) * (0.4 + 0.6 * along) * (1.0 - smoothstep(0.93, 1.0, along));
          float streak = 0.62 + 0.38 * sin(vUv.x * 44.0 + uTime * 0.22 + uPh) * sin(vUv.x * 19.0 - uTime * 0.17 + uPh * 2.0);
          float flick = 0.82 + 0.18 * sin(uTime * 0.6 + uPh);
          float near = smoothstep(2.0, 12.0, vD);
          float a = edge * fadeY * streak * flick * uIntensity * near * exp(-pow(vD * uFog * 0.55, 2.0));
          gl_FragColor = vec4(uColor, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const bx = (rnd() - 0.5) * 120;
    const bz = (rnd() - 0.5) * 120;
    // base of the shaft near seafloor, then up the sun axis
    const base = new THREE.Vector3(bx, -4, bz);
    mesh.position.copy(base).addScaledVector(axis, H / 2);
    mesh.quaternion.copy(quat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    mats.push(mat);
  }
  return { group, mats };
}

/* ------------------------------ marine snow ------------------------------ */
export function buildMarineSnow(count: number): { points: THREE.Points; uCam: { value: THREE.Vector3 }; uScale: { value: number } } {
  const rnd = mulberry32(1234);
  const B = 54;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = rnd() * B;
    pos[i * 3 + 1] = rnd() * B;
    pos[i * 3 + 2] = rnd() * B;
    seed[i] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const uCam = { value: new THREE.Vector3() };
  const uScale = { value: 800 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: UW.uTime, uCam, uScale, uB: { value: B } },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform vec3 uCam; uniform float uB; uniform float uScale;
      varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.1 + aSeed * 20.0) * 1.4 + uTime * 0.18;
        p.y += -uTime * 0.1 * (0.4 + aSeed) + sin(uTime * 0.3 + aSeed * 10.0) * 0.5;
        p.z += cos(uTime * 0.08 + aSeed * 17.0) * 1.4;
        vec3 w = mod(p - uCam + uB * 0.5, uB) - uB * 0.5 + uCam;
        vec4 mv = modelViewMatrix * vec4(w, 1.0);
        float d = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.045 + aSeed * 0.07) * uScale / max(d, 0.1), 1.2, 12.0);
        float tw = 0.65 + 0.35 * sin(uTime * (0.8 + aSeed * 2.0) + aSeed * 40.0);
        vA = smoothstep(uB * 0.5, uB * 0.3, length(w - uCam)) * smoothstep(0.4, 2.0, d) * tw;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){
        float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(0.72, 0.95, 1.0, a * vA * 0.7);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return { points, uCam, uScale };
}

/* ---------------------------- bubble columns ----------------------------- */
export function buildBubbles(vents: [number, number, number][], perVent: number, sprite: THREE.Texture, uScale: { value: number }): THREE.Points {
  const rnd = mulberry32(31);
  const n = vents.length * perVent;
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  let k = 0;
  for (const v of vents) {
    for (let i = 0; i < perVent; i++) {
      pos[k * 3] = v[0];
      pos[k * 3 + 1] = v[1];
      pos[k * 3 + 2] = v[2];
      seed[k] = rnd();
      k++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: UW.uTime, uScale, uMap: { value: sprite }, uFog: { value: FOG_DENSITY } },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform float uScale; uniform float uFog;
      varying float vA;
      void main(){
        float H = 16.0 + aSeed * 8.0;
        float life = fract(aSeed * 7.31 + uTime * (0.05 + aSeed * 0.05));
        float y = life * H;
        vec3 p = position;
        p.y += y;
        p.x += sin(uTime * 1.1 + aSeed * 40.0) * 0.22 * (0.3 + life) + (aSeed - 0.5) * 0.7;
        p.z += cos(uTime * 0.9 + aSeed * 31.0) * 0.22 * (0.3 + life) + (fract(aSeed * 13.0) - 0.5) * 0.7;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.12 + aSeed * 0.2) * (0.6 + life * 0.8) * uScale / max(d, 0.1), 1.5, 48.0);
        vA = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.85, 1.0, life)) * exp(-pow(d * uFog, 2.0)) * smoothstep(0.5, 2.5, d);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying float vA;
      void main(){
        vec4 t = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(t.rgb, t.a * vA);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}

/* ----------------------------- burst particles ---------------------------- */
interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  buoy: number;
  drag: number;
  col: THREE.Color;
}

export interface EmitOpts {
  color: THREE.Color | number;
  speed?: number;
  life?: number;
  size?: number;
  buoy?: number;
  drag?: number;
  spread?: number;
  up?: number;
}

export class Effects {
  readonly halo: HaloField;
  private ps: P[] = [];
  private next = 0;
  private c = new THREE.Color();

  constructor(sprite: THREE.Texture, fog: number, readonly cap = 420) {
    this.halo = new HaloField(cap, sprite, fog);
    for (let i = 0; i < cap; i++) {
      this.ps.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, buoy: 0, drag: 1, col: new THREE.Color() });
      this.halo.add(0, -500, 0, this.c, 0, 0);
    }
  }

  emit(x: number, y: number, z: number, n: number, o: EmitOpts) {
    const col = o.color instanceof THREE.Color ? o.color : this.c.set(o.color);
    for (let i = 0; i < n; i++) {
      const p = this.ps[this.next++ % this.cap];
      const sp = (o.speed ?? 3) * (0.35 + Math.random() * 0.75);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spread = o.spread ?? 1;
      p.x = x + (Math.random() - 0.5) * 0.4 * spread;
      p.y = y + (Math.random() - 0.5) * 0.4 * spread;
      p.z = z + (Math.random() - 0.5) * 0.4 * spread;
      p.vx = Math.sin(ph) * Math.cos(th) * sp;
      p.vy = Math.cos(ph) * sp * 0.8 + (o.up ?? 0);
      p.vz = Math.sin(ph) * Math.sin(th) * sp;
      p.max = p.life = (o.life ?? 1.6) * (0.6 + Math.random() * 0.6);
      p.size = (o.size ?? 0.4) * (0.6 + Math.random() * 0.8);
      p.buoy = o.buoy ?? 0.6;
      p.drag = o.drag ?? 1.2;
      p.col.copy(col);
    }
  }

  update(dt: number) {
    for (let i = 0; i < this.cap; i++) {
      const p = this.ps[i];
      if (p.life <= 0) {
        this.halo.set(i, 0, 0);
        continue;
      }
      p.life -= dt;
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.buoy * dt;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = Math.max(0, p.life / p.max);
      this.halo.setPos(i, p.x, p.y, p.z);
      this.halo.setColor(i, p.col);
      this.halo.set(i, p.size * (0.5 + 0.8 * t), Math.min(1, t * 1.6));
    }
    this.halo.commit();
  }
}
