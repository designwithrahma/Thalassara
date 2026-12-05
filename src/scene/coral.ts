import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CORAL_PALETTE } from "./content";
import { HaloField } from "./halos";
import { LAYOUT } from "./layout";
import { fbm, mulberry32, smoothstep } from "./noise";
import { heightAt } from "./terrain";
import { UW } from "./uw";

type Geo = THREE.BufferGeometry;

function clean(g: Geo): Geo {
  const n = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(n.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") n.deleteAttribute(name);
  if (!n.attributes.uv) n.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
  return n;
}

function tube(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 5): Geo {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return clean(g);
}

function normalizeHeight(g: Geo): Geo {
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  g.translate(0, -bb.min.y, 0);
  const s = 1 / Math.max(0.0001, bb.max.y - bb.min.y);
  g.scale(s, s, s);
  g.computeVertexNormals();
  return g;
}

function branchy(seed: number, depth: number, planar: boolean, spread: number, radius: number): Geo {
  const rnd = mulberry32(seed);
  const geos: Geo[] = [];
  const grow = (p: THREE.Vector3, d: THREE.Vector3, len: number, r: number, k: number) => {
    const e = p.clone().addScaledVector(d, len);
    geos.push(tube(p, e, r, r * 0.72));
    if (k <= 0) return;
    const n = planar ? 2 + (rnd() < 0.35 ? 1 : 0) : 2 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const nd = d.clone();
      if (planar) {
        const a = (i - (n - 1) / 2) * spread + (rnd() - 0.5) * 0.25;
        nd.applyAxisAngle(new THREE.Vector3(0, 0, 1), a);
      } else {
        const axis = new THREE.Vector3(rnd() - 0.5, 0, rnd() - 0.5).normalize();
        nd.applyAxisAngle(axis, spread * (0.6 + rnd() * 0.8));
        nd.applyAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
        nd.y += 0.35;
        nd.normalize();
      }
      grow(e, nd, len * (0.7 + rnd() * 0.12), r * 0.72, k - 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0.42, radius, depth);
  return normalizeHeight(mergeGeometries(geos)!);
}

function tubeCluster(seed: number): Geo {
  const rnd = mulberry32(seed);
  const geos: Geo[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rnd() * 6.28;
    const d = Math.sqrt(rnd()) * 0.32;
    const h = 0.55 + rnd() * 0.6;
    const g = new THREE.CylinderGeometry(0.09 + rnd() * 0.03, 0.07 + rnd() * 0.04, h, 8, 1, false);
    g.translate(0, h / 2, 0);
    g.rotateZ((rnd() - 0.5) * 0.5);
    g.rotateY(rnd() * 6);
    g.translate(Math.cos(a) * d, 0, Math.sin(a) * d);
    geos.push(clean(g));
  }
  return normalizeHeight(mergeGeometries(geos)!);
}

function brainDome(): Geo {
  const g = new THREE.SphereGeometry(0.5, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + 0.07 * Math.sin(26 * x + 5 * Math.sin(9 * z) + 3 * y);
    pos.setXYZ(i, x * k, y * k * 0.8, z * k);
  }
  return normalizeHeight(clean(g));
}

function tableCoral(): Geo {
  const geos: Geo[] = [];
  const stem = new THREE.CylinderGeometry(0.1, 0.16, 0.5, 8);
  stem.translate(0, 0.25, 0);
  geos.push(clean(stem));
  const plate = new THREE.CylinderGeometry(0.62, 0.34, 0.14, 16);
  plate.translate(0, 0.55, 0);
  geos.push(clean(plate));
  const plate2 = new THREE.CylinderGeometry(0.4, 0.3, 0.12, 14);
  plate2.translate(0.05, 0.68, 0.03);
  geos.push(clean(plate2));
  return normalizeHeight(mergeGeometries(geos)!);
}

interface TypeDef {
  geo: () => Geo;
  kx: number;
  ky: number;
  weight: number;
}

const TYPES: TypeDef[] = [
  { geo: () => branchy(7, 3, false, 0.75, 0.075), kx: 1.0, ky: 1.5, weight: 0.3 },
  { geo: () => tubeCluster(3), kx: 1.0, ky: 1.1, weight: 0.2 },
  { geo: () => brainDome(), kx: 0.55, ky: 0.55, weight: 0.15 },
  { geo: () => branchy(11, 4, true, 0.55, 0.035), kx: 1.3, ky: 1.4, weight: 0.2 },
  { geo: () => tableCoral(), kx: 0.75, ky: 0.85, weight: 0.15 },
];

export interface Coral {
  x: number;
  y: number;
  z: number;
  tip: THREE.Vector3;
  type: number;
  slot: number;
  color: THREE.Color;
  phase: number;
  lit: boolean;
  litT: number;
  hover: number;
  glow: number;
  halo: number;
  haloBase: number;
  note: number;
  hitR: number;
}

interface Wave {
  x: number;
  z: number;
  t0: number;
  strength: number;
}

export class CoralReef {
  readonly group = new THREE.Group();
  readonly corals: Coral[] = [];
  readonly hit: THREE.InstancedMesh;
  litCount = 0;
  private waves: Wave[] = [];
  private typeMeshes: THREE.InstancedMesh[] = [];
  private glowArr: Float32Array[] = [];

  constructor(private halo: HaloField, density = 1) {
    const rnd = mulberry32(4242);
    const palettes = [
      [0, 1, 7, 4, 0, 1],
      [3, 6, 2, 5, 3, 6],
      [0, 2, 3, 7, 5, 1],
      [3, 0, 6, 4, 2, 7],
    ];
    const colors = CORAL_PALETTE.map((c) => new THREE.Color(c));
    // placement
    const placed: { x: number; z: number }[] = [];
    LAYOUT.reefs.forEach((reef, ri) => {
      const want = reef.n; // Stable identities across graphics presets and devices.
      void density;
      let tries = 0;
      let n = 0;
      while (n < want && tries++ < want * 60) {
        const a = rnd() * Math.PI * 2;
        const d = reef.r * Math.sqrt(rnd());
        const x = reef.x + Math.cos(a) * d;
        const z = reef.z + Math.sin(a) * d;
        if (fbm(x * 0.14 + 5, z * 0.14 - 3, 3) < 0.36 - (1 - d / reef.r) * 0.12) continue;
        if (placed.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.0)) continue;
        placed.push({ x, z });
        // weighted type
        let r = rnd();
        let type = 0;
        for (let k = 0; k < TYPES.length; k++) {
          r -= TYPES[k].weight;
          if (r <= 0) {
            type = k;
            break;
          }
        }
        const s = (0.7 + Math.pow(rnd(), 1.6) * 1.4) * (1.1 - (d / reef.r) * 0.35);
        const td = TYPES[type];
        const y = heightAt(x, z) - 0.05;
        const color = colors[palettes[ri][(rnd() * palettes[ri].length) | 0]].clone();
        color.offsetHSL((rnd() - 0.5) * 0.05, 0, (rnd() - 0.5) * 0.08);
        const tip = new THREE.Vector3(x, y + td.ky * s * 0.85, z);
        const coral: Coral = {
          x,
          y,
          z,
          tip,
          type,
          slot: 0,
          color,
          phase: rnd() * 6.28,
          lit: false,
          litT: 0,
          hover: 0,
          glow: 0,
          halo: -1,
          haloBase: 1.2 * td.ky * s + 0.6,
          note: this.corals.length,
          hitR: Math.max(1.1, td.ky * s * 0.65, td.kx * s * 0.8),
        };
        (coral as Coral & { s: number }).s = s;
        this.corals.push(coral);
        n++;
      }
    });

    // instanced meshes per type
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = UW.uTime;
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute vec3 aCol; attribute float aGlow; attribute float aPh;
          varying vec3 vCol; varying float vGlow; varying float vTip;
          uniform float uTime;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vCol = aCol; vTip = clamp( position.y, 0.0, 1.0 );
          vGlow = aGlow + 0.3 + 0.14 * sin( uTime * 1.4 + aPh );
          float sw = position.y * position.y;
          transformed.x += sin( uTime * 0.8 + aPh + position.y * 3.0 ) * 0.05 * sw;
          transformed.z += cos( uTime * 0.7 + aPh * 1.3 + position.y * 2.5 ) * 0.04 * sw;`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCol; varying float vGlow; varying float vTip;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vCol * ( 0.7 + 0.3 * vTip );")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          vec3 glowCol = mix( vCol, vec3( 0.55, 1.0, 0.95 ), clamp( vGlow - 0.45, 0.0, 0.7 ) * 0.55 );
          totalEmissiveRadiance += glowCol * vGlow * ( 0.2 + 0.95 * vTip ) * 1.35;`
        );
    };

    const byType: Coral[][] = TYPES.map(() => []);
    this.corals.forEach((c) => byType[c.type].push(c));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    TYPES.forEach((td, ti) => {
      const list = byType[ti];
      const geo = td.geo();
      const count = Math.max(1, list.length);
      const aCol = new Float32Array(count * 3);
      const aGlow = new Float32Array(count);
      const aPh = new Float32Array(count);
      const im = new THREE.InstancedMesh(geo, mat, count);
      list.forEach((c, i) => {
        c.slot = i;
        const s = (c as Coral & { s: number }).s;
        q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.2, rnd() * 6.28, (rnd() - 0.5) * 0.2));
        m4.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(td.kx * s, td.ky * s, td.kx * s));
        im.setMatrixAt(i, m4);
        aCol[i * 3] = c.color.r;
        aCol[i * 3 + 1] = c.color.g;
        aCol[i * 3 + 2] = c.color.b;
        aPh[i] = c.phase;
      });
      im.count = list.length;
      const gAttr = new THREE.InstancedBufferAttribute(aGlow, 1);
      gAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("aCol", new THREE.InstancedBufferAttribute(aCol, 3));
      geo.setAttribute("aGlow", gAttr);
      geo.setAttribute("aPh", new THREE.InstancedBufferAttribute(aPh, 1));
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = true;
      this.typeMeshes.push(im);
      this.glowArr.push(aGlow);
      this.group.add(im);
    });

    // invisible, generous hit spheres (one instanced mesh, raycast directly)
    this.hit = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ visible: false }), Math.max(1, this.corals.length));
    this.corals.forEach((c, i) => {
      const td = TYPES[c.type];
      const s = (c as Coral & { s: number }).s;
      m4.compose(new THREE.Vector3(c.x, c.y + td.ky * s * 0.5, c.z), new THREE.Quaternion(), new THREE.Vector3(c.hitR, c.hitR, c.hitR));
      this.hit.setMatrixAt(i, m4);
      c.halo = halo.add(c.tip.x, c.tip.y, c.tip.z, c.color.clone().lerp(new THREE.Color(1, 1, 1), 0.35), c.haloBase, 0.2);
    });
    this.hit.count = this.corals.length;
    this.hit.instanceMatrix.needsUpdate = true;
    this.hit.frustumCulled = false;
    this.hit.visible = false;
    this.group.add(this.hit);
  }

  /** Light a coral permanently and send a bioluminescent ripple across the reef. Returns true if newly lit. */
  activate(i: number, now: number): boolean {
    const c = this.corals[i];
    if (!c) return false;
    const fresh = !c.lit;
    if (fresh) {
      c.lit = true;
      c.litT = now;
      this.litCount++;
    }
    this.waves.push({ x: c.x, z: c.z, t0: now, strength: fresh ? 1 : 0.55 });
    if (this.waves.length > 7) this.waves.shift();
    return fresh;
  }

  setHover(i: number) {
    this.corals.forEach((c, k) => {
      c.hover = k === i ? 1 : 0;
    });
  }

  update(now: number, dt: number) {
    const arrs = this.glowArr;
    void dt;
    for (let k = 0; k < this.corals.length; k++) {
      const c = this.corals[k];
      let wv = 0;
      for (let w = 0; w < this.waves.length; w++) {
        const wave = this.waves[w];
        const d = Math.hypot(c.x - wave.x, c.z - wave.z);
        const tt = now - wave.t0 - d / 13;
        if (tt > 0 && tt < 4) {
          const v = Math.exp(-tt * 1.5) * Math.min(1, tt * 7) * (1 - smoothstep(12, 40, d)) * wave.strength;
          if (v > wv) wv = v;
        }
      }
      let lit = 0;
      if (c.lit) lit = Math.min(1, (now - c.litT) * 2.2) * (0.8 + 0.14 * Math.sin(now * 1.7 + c.phase));
      const g = Math.max(lit, wv * 1.25) + (c.hover > 0.5 ? 0.35 : 0);
      c.glow = g;
      arrs[c.type][c.slot] = g;
      const ha = Math.min(1, 0.2 + 0.6 * g);
      this.halo.set(c.halo, c.haloBase * (1 + 0.55 * g), ha);
    }
    this.typeMeshes.forEach((m) => {
      (m.geometry.attributes.aGlow as THREE.BufferAttribute).needsUpdate = true;
    });
    // retire old waves
    if (this.waves.length && now - this.waves[0].t0 > 6) this.waves.shift();
  }

  dispose() {
    this.typeMeshes.forEach((m) => m.geometry.dispose());
    this.hit.geometry.dispose();
  }
}
