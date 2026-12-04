import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { Navigation } from "../../src/scene/navigation";
import { CARVES } from "../../src/scene/layout";
describe("swimming sweeps", () => {
  it("blocks fast movement through a solid wall", () => {
    const n = new Navigation();
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(1, 15, 20),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    );
    wall.position.set(0, 7.5, 0);
    wall.updateMatrixWorld();
    n.add(wall);
    const p = n.resolve(
      new THREE.Vector3(-10, 5, 0),
      new THREE.Vector3(10, 5, 0),
    );
    expect(p.x).toBeLessThan(-1);
    n.dispose();
  });
  it("slides along a wall", () => {
    const n = new Navigation();
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(1, 15, 40),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    );
    wall.position.set(0, 7.5, 0);
    wall.updateMatrixWorld();
    n.add(wall);
    const p = n.resolve(
      new THREE.Vector3(-3, 5, 0),
      new THREE.Vector3(4, 5, 8),
    );
    expect(p.x).toBeLessThan(-1);
    expect(p.z).toBeCloseTo(8);
    n.dispose();
  });
  it("permits tunnel coordinates beyond the old radial boundary", () => {
    const n = new Navigation();
    const c = CARVES.reduce((a, b) =>
      Math.hypot(a.x, a.z) > Math.hypot(b.x, b.z) ? a : b,
    );
    const p = new THREE.Vector3(c.x, 3, c.z);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(84);
    expect(n.resolve(p, p).distanceTo(p)).toBeLessThan(0.01);
  });
});
