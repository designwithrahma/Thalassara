import * as THREE from "three";
import { Mats } from "./materials";
import { patchMaterial } from "./uw";
import { mulberry32 } from "./noise";

export interface RelicModel {
  group: THREE.Group;
  /** extra per-model animation */
  tick: (t: number, excite: number) => void;
  /** halo colour */
  glow: THREE.Color;
  haloSize: number;
}

function runeTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 128, 160);
  const rnd = mulberry32(9);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 16 + col * 26;
      const y = 18 + row * 20;
      ctx.beginPath();
      const n = 2 + ((rnd() * 3) | 0);
      ctx.moveTo(x + rnd() * 12, y + rnd() * 12);
      for (let k = 0; k < n; k++) ctx.lineTo(x + rnd() * 14, y + rnd() * 14);
      ctx.stroke();
    }
  }
  ctx.strokeRect(6, 6, 116, 148);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const lathe = (pts: [number, number][], s = 1, seg = 20) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r * s, y * s)),
    seg
  );

export function buildRelicModel(id: string, m: Mats): RelicModel {
  const g = new THREE.Group();
  let tick: RelicModel["tick"] = () => {};
  let glow = new THREE.Color(0x7ff3ff);
  let haloSize = 5;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.castShadow = false;
    g.add(mesh);
    return mesh;
  };

  switch (id) {
    case "tablet": {
      const stone = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x4f5860, roughness: 0.8 }), { tri: 0.9, moss: 0.1 });
      const runes = new THREE.MeshStandardMaterial({
        color: 0x39434a,
        roughness: 0.7,
        emissive: new THREE.Color(0x55ffe6),
        emissiveMap: runeTexture(),
        emissiveIntensity: 1.7,
      });
      add(new THREE.BoxGeometry(0.98, 1.3, 0.14), stone);
      add(new THREE.PlaneGeometry(0.88, 1.1), runes, [0, 0, 0.076]);
      add(new THREE.CylinderGeometry(0.49, 0.49, 0.14, 20, 1, false, 0, Math.PI), stone, [0, 0.65, 0], [Math.PI / 2, 0, 0]);
      glow = new THREE.Color(0x55ffe6);
      break;
    }
    case "astrolabe": {
      const rings: THREE.Mesh[] = [];
      [0.56, 0.44, 0.32].forEach((r, i) => {
        const ring = add(new THREE.TorusGeometry(r, 0.035, 8, 40), m.gold, [0, 0, 0], [i * 0.9, i * 0.5, 0]);
        rings.push(ring);
      });
      add(new THREE.SphereGeometry(0.1, 12, 10), m.gold);
      add(new THREE.BoxGeometry(1.1, 0.03, 0.06), m.gold, [0, 0, 0], [0, 0, 0.5]);
      add(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 8), m.gold, [0, -0.62, 0]);
      tick = (t) => {
        rings[0].rotation.x = t * 0.5;
        rings[1].rotation.y = t * 0.7;
        rings[2].rotation.z = -t * 0.9;
      };
      glow = new THREE.Color(0xffd36b);
      break;
    }
    case "chalice": {
      add(
        lathe(
          [
            [0.001, 0],
            [0.3, 0],
            [0.33, 0.06],
            [0.12, 0.14],
            [0.08, 0.5],
            [0.2, 0.6],
            [0.36, 0.82],
            [0.42, 1.08],
            [0.38, 1.1],
            [0.35, 0.84],
            [0.001, 0.68],
          ],
          0.85,
          22
        ),
        new THREE.MeshStandardMaterial({ color: 0xdde8ee, metalness: 1, roughness: 0.22, side: THREE.DoubleSide, emissive: 0x20323a, emissiveIntensity: 0.35 }),
        [0, -0.45, 0]
      );
      add(new THREE.CircleGeometry(0.33, 20), new THREE.MeshBasicMaterial({ color: 0x8ff6ff }), [0, 0.41, 0], [-Math.PI / 2, 0, 0]);
      glow = new THREE.Color(0x9ef2ff);
      break;
    }
    case "crown": {
      add(new THREE.CylinderGeometry(0.46, 0.4, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.28, side: THREE.DoubleSide, emissive: 0x6a4300, emissiveIntensity: 0.4 }));
      add(new THREE.TorusGeometry(0.43, 0.04, 6, 24), m.gold, [0, -0.15, 0], [Math.PI / 2, 0, 0]);
      const gem = new THREE.MeshStandardMaterial({ color: 0xff3355, emissive: 0xff2244, emissiveIntensity: 1.4, roughness: 0.2 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const x = Math.cos(a) * 0.45;
        const z = Math.sin(a) * 0.45;
        add(new THREE.ConeGeometry(0.07, 0.4 + (i % 2) * 0.12, 6), m.gold, [x, 0.3 + (i % 2) * 0.06, z]);
        add(new THREE.SphereGeometry(0.055, 8, 6), i % 2 ? gem : new THREE.MeshStandardMaterial({ color: 0x33aaff, emissive: 0x2288ff, emissiveIntensity: 1.4 }), [x, 0.52 + (i % 2) * 0.12, z]);
      }
      g.rotation.x = 0.35;
      glow = new THREE.Color(0xffc94a);
      break;
    }
    case "mask": {
      const gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.25, emissive: 0x6a4300, emissiveIntensity: 0.4 });
      const face = add(new THREE.SphereGeometry(0.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.86), gold);
      face.scale.set(0.82, 1.05, 0.46);
      add(new THREE.BoxGeometry(0.24, 0.035, 0.05), m.void, [-0.17, 0.08, 0.2], [0, 0, -0.1]);
      add(new THREE.BoxGeometry(0.24, 0.035, 0.05), m.void, [0.17, 0.08, 0.2], [0, 0, 0.1]);
      add(new THREE.BoxGeometry(0.08, 0.32, 0.13), gold, [0, -0.08, 0.22]);
      add(new THREE.BoxGeometry(0.22, 0.03, 0.05), m.void, [0, -0.33, 0.2]);
      for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(0.05, 0.3 - Math.abs(i) * 0.05, 5), gold, [i * 0.14, 0.56 - Math.abs(i) * 0.05, 0.02], [0, 0, -i * 0.15]);
      glow = new THREE.Color(0xffd36b);
      break;
    }
    case "amphora": {
      const clay = new THREE.MeshStandardMaterial({ color: 0xb4663c, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
      add(
        lathe(
          [
            [0.001, 0],
            [0.14, 0],
            [0.28, 0.2],
            [0.4, 0.55],
            [0.42, 0.8],
            [0.34, 1.1],
            [0.2, 1.3],
            [0.14, 1.45],
            [0.19, 1.56],
            [0.2, 1.6],
            [0.12, 1.58],
          ],
          0.8,
          20
        ),
        clay,
        [0, -0.65, 0]
      );
      add(new THREE.TorusGeometry(0.2, 0.035, 6, 12, Math.PI), clay, [-0.16, 0.45, 0], [0, 0, Math.PI / 2 + 0.3]);
      add(new THREE.TorusGeometry(0.2, 0.035, 6, 12, Math.PI), clay, [0.16, 0.45, 0], [0, 0, -Math.PI / 2 - 0.3]);
      add(new THREE.TorusGeometry(0.32, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0x66f0ff }), [0, 0.0, 0], [Math.PI / 2, 0, 0]).scale.set(1.05, 1.05, 1);
      add(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9ff8ff }), [0, 0.65, 0]);
      glow = new THREE.Color(0x66f0ff);
      break;
    }
    case "orb": {
      add(new THREE.SphereGeometry(0.28, 20, 14), new THREE.MeshBasicMaterial({ color: 0xd9fbff }));
      const shell = new THREE.MeshStandardMaterial({ color: 0x7fe8ff, emissive: 0x2fd0ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false });
      add(new THREE.SphereGeometry(0.46, 24, 18), shell);
      const r1 = add(new THREE.TorusGeometry(0.62, 0.015, 6, 48), new THREE.MeshBasicMaterial({ color: 0x9ff8ff }));
      const r2 = add(new THREE.TorusGeometry(0.7, 0.012, 6, 48), new THREE.MeshBasicMaterial({ color: 0xc8b9ff }));
      tick = (t) => {
        r1.rotation.set(t * 0.8, t * 0.3, 0);
        r2.rotation.set(1.2 + t * 0.4, -t * 0.6, 0);
      };
      haloSize = 7;
      break;
    }
    case "pearl": {
      add(
        new THREE.SphereGeometry(0.5, 28, 20),
        new THREE.MeshStandardMaterial({ color: 0xfff2f6, roughness: 0.12, metalness: 0.15, emissive: 0xff9ec6, emissiveIntensity: 0.65 })
      );
      glow = new THREE.Color(0xffb6d6);
      haloSize = 8;
      break;
    }
    default:
      add(new THREE.OctahedronGeometry(0.4), m.gold);
  }
  return { group: g, tick, glow, haloSize };
}

/** Giant clam whose shell opens when the reef is awake. */
export function buildClam() {
  const root = new THREE.Group();
  const shellMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xe0c3a4, roughness: 0.75, side: THREE.DoubleSide }), { tri: 0.5, moss: 0.35 });
  const fleshMat = new THREE.MeshStandardMaterial({ color: 0xd44a8a, emissive: 0xaa2266, emissiveIntensity: 0.6, roughness: 0.5 });
  const mk = (flip: boolean) => {
    const geo = new THREE.SphereGeometry(2.1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const phi = Math.atan2(z, x);
      const rim = 1 - y / 2.1;
      const k = 1 + 0.09 * Math.cos(phi * 14) * (0.4 + rim);
      pos.setXYZ(i, x * k * 1.0, y * 0.55 * (flip ? -1 : 1), z * k * 0.85);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, shellMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const bottom = mk(true);
  bottom.position.y = 0.9;
  const flesh = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), fleshMat);
  flesh.rotation.x = -Math.PI / 2;
  flesh.scale.set(1, 0.85, 1);
  flesh.position.y = 0.55;
  const lid = new THREE.Group();
  const top = mk(false);
  top.position.set(0, 0, 1.7);
  lid.add(top);
  lid.position.set(0, 1.0, -1.7);
  root.add(bottom, flesh, lid);
  return { root, lid };
}
