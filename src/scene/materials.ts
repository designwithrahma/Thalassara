import * as THREE from "three";
import { patchMaterial } from "./uw";

/** Shared material library for architecture, statues and props. */
export function makeMaterials() {
  const std = (color: number, rough = 0.9, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

  return {
    marble: patchMaterial(std(0xd8d0bc, 0.82), { tri: 0.3, moss: 0.55 }),
    marbleDS: patchMaterial(std(0xd8d0bc, 0.82, 0, { side: THREE.DoubleSide }), { tri: 0.3, moss: 0.55 }),
    sandstone: patchMaterial(std(0xcdb48a, 0.92), { tri: 0.26, moss: 0.5 }),
    darkStone: patchMaterial(std(0x7d8587, 0.92), { tri: 0.3, moss: 0.6 }),
    churchStone: patchMaterial(std(0xa9a69b, 0.92), { tri: 0.3, moss: 0.6 }),
    turquoise: patchMaterial(std(0x2ba39a, 0.42, 0.15, { side: THREE.DoubleSide }), { tri: 0.45, triAmt: 0.35, moss: 0.2 }),
    turquoiseSolid: patchMaterial(std(0x2a9d94, 0.45, 0.15), { tri: 0.45, triAmt: 0.35, moss: 0.2 }),
    wood: patchMaterial(std(0x4f3a28, 0.9), { tri: 0.5, triAmt: 0.5, moss: 0.4, caustic: 0.4 }),
    bronze: patchMaterial(std(0x5c8f7c, 0.5, 0.7), { tri: 0.5, triAmt: 0.5, moss: 0.2, caustic: 0.4 }),
    gold: std(0xffc94a, 0.28, 1, { emissive: 0x6a4300, emissiveIntensity: 0.35 }),
    silver: std(0xdfe8ee, 0.25, 1, { emissive: 0x1d2a33, emissiveIntensity: 0.3 }),
    // windows / voids
    void: (() => {
      const m = std(0x03080b, 1);
      m.userData.noShadow = true;
      return m;
    })(),
    water: (() => {
      const m = new THREE.MeshBasicMaterial({ color: 0x0a3a4a });
      m.userData.noShadow = true;
      return m;
    })(),
  };
}

export type Mats = ReturnType<typeof makeMaterials>;
