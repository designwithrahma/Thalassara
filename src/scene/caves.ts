import * as THREE from "three";
import { Builder, rockGeometry, V3 } from "./build";
import { CaveCfg } from "./layout";
import { Mats } from "./materials";
import { fbm3, mulberry32, smoothstep } from "./noise";
import { VaultDoorTex, makeVaultDoorTexture } from "./textures";
import { patchMaterial } from "./uw";

export interface CaveBuild {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  crystals: { pos: THREE.Vector3; color: THREE.Color }[];
  /** point on the inner wall (local) with the orientation of a decal that faces into the tunnel */
  wall: (t: number, th: number) => { pos: V3; yaw: number; pitch: number };
  point: (t: number) => THREE.Vector3;
  tangent: (t: number) => THREE.Vector3;
  door?: { group: THREE.Group; tex: VaultDoorTex; baseY: number; radius: number; t: number };
  treasure?: { group: THREE.Group; lid: THREE.Group; chest: THREE.Vector3; chestGlow: THREE.Mesh; center: THREE.Vector3 };
}

const up = new THREE.Vector3(0, 1, 0);

export function buildCave(cfg: CaveCfg, m: Mats, crystalHex: number[], seed: number): CaveBuild {
  const rnd = mulberry32(seed);
  const curve = new THREE.CatmullRomCurve3(cfg.path.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.5);
  const doorT = 0.585;
  const so = seed * 3.17;

  const side = new THREE.Vector3();
  const upv = new THREE.Vector3();
  const surf = (t: number, th: number, out = new THREE.Vector3()) => {
    const c = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    side.crossVectors(T, up).normalize();
    upv.crossVectors(side, T).normalize();
    const dx = side.x * Math.cos(th) + upv.x * Math.sin(th);
    const dy = side.y * Math.cos(th) + upv.y * Math.sin(th);
    const dz = side.z * Math.cos(th) + upv.z * Math.sin(th);
    let R = cfg.radius(t);
    const calm = cfg.vault ? 1 - 0.85 * Math.exp(-Math.pow((t - doorT) / 0.05, 2)) : 1;
    const n1 = fbm3((c.x + dx * R) * 0.2 + so, (c.y + dy * R) * 0.2, (c.z + dz * R) * 0.2, 3);
    R *= 1 + (n1 - 0.5) * 0.6 * calm;
    let x = c.x + dx * R;
    let y = c.y + dy * R;
    let z = c.z + dz * R;
    const n2 = fbm3(x * 0.8 + so, y * 0.8, z * 0.8, 2);
    const k = (n2 - 0.5) * 0.45 * calm;
    x += dx * k;
    y += dy * k;
    z += dz * k;
    if (y < cfg.floor) y = cfg.floor + (fbm3(x * 0.6, 3, z * 0.6, 2) - 0.5) * 0.14;
    return out.set(x, y, z);
  };

  // ---- shell
  const N = 96;
  const M = 22;
  const pos = new Float32Array(((N + 1) * (M + 1) + 1) * 3);
  const uv = new Float32Array(((N + 1) * (M + 1) + 1) * 2);
  const tmp = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= M; j++) {
      surf(i / N, (j / M) * Math.PI * 2, tmp);
      const idx = i * (M + 1) + j;
      pos[idx * 3] = tmp.x;
      pos[idx * 3 + 1] = tmp.y;
      pos[idx * 3 + 2] = tmp.z;
      uv[idx * 2] = j / M;
      uv[idx * 2 + 1] = i / N;
    }
  }
  const endC = curve.getPointAt(1);
  const capIdx = (N + 1) * (M + 1);
  pos[capIdx * 3] = endC.x;
  pos[capIdx * 3 + 1] = Math.max(cfg.floor + 0.5, endC.y - 0.5);
  pos[capIdx * 3 + 2] = endC.z - 0.8;
  const index: number[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      const b = a + 1;
      const c = a + (M + 1);
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  for (let j = 0; j < M; j++) {
    const a = N * (M + 1) + j;
    index.push(a, a + 1, capIdx);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const rockShell = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x5a686e, roughness: 0.96, side: THREE.DoubleSide }), { tri: 0.28, moss: 0.55, caustic: 0.3 });
  const rockSolid = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x5a686e, roughness: 0.96 }), { tri: 0.3, moss: 0.6 });
  const shell = new THREE.Mesh(geo, rockShell);
  shell.castShadow = true;
  shell.receiveShadow = true;
  const group = new THREE.Group();
  group.add(shell);

  // ---- boulders piled over the tunnel so it reads as a rocky hill
  const b = new Builder();
  const variants = [1, 2, 3, 4].map((s) => rockGeometry(1, s + seed, 1, 0.8));
  const place = (t: number, th: number, size: number, extra = 0) => {
    const p = surf(t, th);
    const c = curve.getPointAt(t);
    const dir = p.clone().sub(c).normalize();
    // keep the boulder wholly outside the tunnel wall so it never pokes into the interior
    p.addScaledVector(dir, size * 1.32 + 0.25 + extra);
    b.add(variants[(rnd() * variants.length) | 0], rockSolid, [p.x, Math.max(p.y, size * 0.3) - size * 0.1, p.z], [rnd() * 3, rnd() * 6, rnd() * 3], [size * (0.9 + rnd() * 0.4), size * 0.9, size * (0.9 + rnd() * 0.4)]);
  };
  // frame the mouth with a rocky arch (upper half only so the entrance stays clear)
  for (let k = 0; k < 9; k++) place(0.004 + rnd() * 0.03, (0.04 + (k / 8) * 0.92) * Math.PI, 1.2 + rnd() * 1.1, 0.2);
  for (let k = 0; k < 26; k++) place(0.06 + rnd() * 0.9, (0.12 + rnd() * 0.76) * Math.PI, 1.6 + rnd() * 1.8);
  for (let k = 0; k < 8; k++) place(0.05 + rnd() * 0.9, (rnd() < 0.5 ? 0.02 : 0.98) * Math.PI, 1.2 + rnd() * 1.2);
  group.add(b.build(true, true));
  variants.forEach((v) => v.dispose());

  // ---- glowing crystal clusters along the walls
  const cb = new Builder();
  const crystals: CaveBuild["crystals"] = [];
  const crystalMats = crystalHex.map((hex) => {
    const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 1.15, roughness: 0.25, flatShading: true });
    mat.userData.noShadow = true;
    return mat;
  });
  const nCl = cfg.vault ? 16 : 24;
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let k = 0; k < nCl; k++) {
    const t = 0.1 + rnd() * 0.82;
    const th = rnd() < 0.5 ? (rnd() - 0.5) * 1.5 + Math.PI : (rnd() - 0.5) * 1.5;
    const cmat = Math.floor(rnd() * crystalMats.length);
    const p = surf(t, th);
    const c = curve.getPointAt(t);
    const inward = c.clone().sub(p).normalize();
    q.setFromUnitVectors(up, inward);
    for (let s = 0; s < 3 + ((rnd() * 3) | 0); s++) {
      const h = 0.6 + rnd() * 1.3;
      const r = 0.1 + rnd() * 0.16;
      const jit = new THREE.Vector3((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7);
      const qq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7)));
      e.setFromQuaternion(qq);
      const base = p.clone().add(jit).addScaledVector(inward, h * 0.4);
      cb.add(new THREE.ConeGeometry(r, h, 5), crystalMats[cmat], [base.x, base.y, base.z], [e.x, e.y, e.z]);
    }
    crystals.push({ pos: p.clone().addScaledVector(inward, 0.9), color: new THREE.Color(crystalHex[cmat]) });
  }
  group.add(cb.build(false, false));

  const wall: CaveBuild["wall"] = (t, th) => {
    const p = surf(t, th);
    const c = curve.getPointAt(t);
    const n = c.clone().sub(p).normalize();
    p.addScaledVector(n, 0.08);
    return { pos: [p.x, p.y, p.z], yaw: Math.atan2(n.x, n.z), pitch: -Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)) };
  };

  const result: CaveBuild = {
    group,
    curve,
    crystals,
    wall,
    point: (t) => curve.getPointAt(t),
    tangent: (t) => curve.getTangentAt(t),
  };

  // ---- vault door + treasure chamber (cave A only)
  if (cfg.vault) {
    const c = curve.getPointAt(doorT);
    const T = curve.getTangentAt(doorT);
    const R = cfg.radius(doorT) * 1.05;
    const tex = makeVaultDoorTexture();
    const dg = new THREE.Group();
    dg.position.copy(c);
    dg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T.clone().negate());
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.3, 40), patchMaterial(new THREE.MeshStandardMaterial({ color: 0x4a5558, roughness: 0.9 }), { tri: 0.35, moss: 0.4, caustic: 0.2 }));
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const faceMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissive, emissive: new THREE.Color(0xffffff), emissiveIntensity: 1.7, roughness: 0.85 });
    const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 48), faceMat);
    face.position.z = 0.66;
    dg.add(body, face);
    group.add(dg);
    result.door = { group: dg, tex, baseY: dg.position.y, radius: R, t: doorT };

    // treasure
    const V = curve.getPointAt(0.89);
    const fl = cfg.floor;
    const tg = new THREE.Group();
    const tb = new Builder();
    const chest = new THREE.Group();
    chest.position.set(V.x, fl, V.z - 1.2);
    chest.rotation.y = 0.12;
    const body2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 1.7), m.wood);
    body2.position.y = 0.6;
    chest.add(body2);
    [-1.0, 0, 1.0].forEach((x) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.24, 1.78), m.gold);
      band.position.set(x, 0.6, 0);
      chest.add(band);
    });
    const filler = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 1.45), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xffb02e, emissiveIntensity: 0.9, metalness: 1, roughness: 0.3 }));
    filler.position.y = 1.14;
    chest.add(filler);
    const chestGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    chestGlow.rotation.x = -Math.PI / 2;
    chestGlow.position.y = 1.25;
    chest.add(chestGlow);
    const lid = new THREE.Group();
    lid.position.set(0, 1.2, -0.85);
    const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 2.8, 16), m.wood);
    lidMesh.rotation.z = Math.PI / 2;
    lidMesh.position.z = 0.85;
    lid.add(lidMesh);
    [-1.0, 0, 1.0].forEach((x) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.2, 16), m.gold);
      band.rotation.z = Math.PI / 2;
      band.position.set(x, 0, 0.85);
      lid.add(band);
    });
    chest.add(lid);
    tg.add(chest);

    // coin heaps
    const coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12);
    const heaps: [number, number, number, number][] = [
      [-3.4, 0.6, 2.2, 1.0],
      [3.2, -0.2, 2.0, 0.8],
      [-2.0, -4.2, 2.3, 1.1],
      [2.8, -3.8, 1.8, 0.9],
    ];
    const coinsPer = 150;
    const coins = new THREE.InstancedMesh(coinGeo, m.gold, heaps.length * coinsPer);
    const mm = new THREE.Matrix4();
    const qq = new THREE.Quaternion();
    let ci = 0;
    heaps.forEach(([dx, dz, rad, hgt]) => {
      for (let k = 0; k < coinsPer; k++) {
        const a = rnd() * Math.PI * 2;
        const d = rad * Math.sqrt(rnd());
        const h = hgt * Math.pow(Math.max(0, 1 - (d / rad) * (d / rad)), 1.2);
        qq.setFromEuler(new THREE.Euler((rnd() - 0.5) * 1.4, rnd() * 6, (rnd() - 0.5) * 1.4));
        mm.compose(new THREE.Vector3(V.x + dx + Math.cos(a) * d, fl + h + 0.05 + rnd() * 0.08, V.z + dz + Math.sin(a) * d), qq, new THREE.Vector3(1, 1, 1).multiplyScalar(0.9 + rnd() * 0.3));
        coins.setMatrixAt(ci++, mm);
      }
    });
    coins.frustumCulled = false;
    coins.castShadow = false;
    tg.add(coins);

    // gems
    const gemCols = [0xff3b6a, 0x38c6ff, 0x62ffa8, 0xc78bff, 0xffd34a];
    gemCols.forEach((col, gi) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.2, flatShading: true });
      mat.userData.noShadow = true;
      for (let k = 0; k < 4; k++) {
        const hp = heaps[(gi + k) % heaps.length];
        const a = rnd() * 6.28;
        const d = hp[2] * 0.7 * Math.sqrt(rnd());
        const h = hp[3] * Math.pow(Math.max(0, 1 - (d / hp[2]) * (d / hp[2])), 1.2);
        const s = 0.16 + rnd() * 0.16;
        tb.add(new THREE.OctahedronGeometry(1, 0), mat, [V.x + hp[0] + Math.cos(a) * d, fl + h + s * 0.7, V.z + hp[1] + Math.sin(a) * d], [rnd() * 3, rnd() * 3, rnd() * 3], [s, s * 1.4, s]);
      }
    });
    // golden idol on a pedestal + goblets
    tb.add(new THREE.BoxGeometry(1.8, 1.4, 1.8), m.marble, [V.x, fl + 0.7, V.z - 5.2]);
    tb.add(
      new THREE.LatheGeometry(
        [[0.5, 0], [0.45, 0.4], [0.36, 1.0], [0.3, 1.5], [0.36, 1.9], [0.2, 2.15], [0.2, 2.45], [0.26, 2.6], [0.001, 2.7]].map(([r, y]) => new THREE.Vector2(r * 0.7, y * 0.7)),
        18
      ),
      m.gold,
      [V.x, fl + 1.4, V.z - 5.2]
    );
    [[-1.2, -2.0], [1.4, -2.4], [0.4, 1.4]].forEach(([dx, dz]) =>
      tb.add(
        new THREE.LatheGeometry(
          [[0.001, 0], [0.2, 0], [0.06, 0.1], [0.05, 0.35], [0.22, 0.5], [0.3, 0.75], [0.26, 0.76], [0.2, 0.52], [0.001, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)),
          14
        ),
        m.gold,
        [V.x + dx, fl + 0.05, V.z + dz]
      )
    );
    tg.add(tb.build(false, false));
    tg.visible = false;
    group.add(tg);
    result.treasure = { group: tg, lid, chest: new THREE.Vector3(V.x, fl + 1.0, V.z - 1.2), chestGlow, center: new THREE.Vector3(V.x, fl, V.z) };
  }

  void smoothstep;
  return result;
}
