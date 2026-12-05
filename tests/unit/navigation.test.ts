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

describe('camera-volume regressions',()=>{
  it('blocks a grazing corner even when the centre ray misses',()=>{
    const n=new Navigation();
    const box=new THREE.Mesh(new THREE.BoxGeometry(1,8,1),new THREE.MeshBasicMaterial());
    box.position.set(0,5,0);box.updateMatrixWorld();n.add(box);
    const p=n.resolve(new THREE.Vector3(-3,5,.9),new THREE.Vector3(3,5,.9));
    expect(p.x).toBeLessThan(-.5);n.dispose();
  });
  it('does not block slide or retreat along a touched surface',()=>{
    const n=new Navigation();const box=new THREE.Mesh(new THREE.BoxGeometry(1,10,10));
    box.position.y=5;box.updateMatrixWorld();n.add(box);
    const start=new THREE.Vector3(-1.04,5,0);
    expect(n.resolve(start,new THREE.Vector3(-1.04,5,3)).z).toBeCloseTo(3);
    expect(n.resolve(start,new THREE.Vector3(-3,5,0)).x).toBeCloseTo(-3);n.dispose();
  });
  it('refreshes a moving vault collider without retaining the closed bounds',()=>{
    const n=new Navigation();const door=new THREE.Mesh(new THREE.BoxGeometry(1,8,8));
    door.position.y=4;door.updateMatrixWorld();n.add(door,true);
    expect(n.segmentClear(new THREE.Vector3(-4,3,0),new THREE.Vector3(4,3,0))).toBe(false);
    door.position.y=20;n.sync();
    expect(n.segmentClear(new THREE.Vector3(-4,3,0),new THREE.Vector3(4,3,0))).toBe(true);n.dispose();
  });
});
