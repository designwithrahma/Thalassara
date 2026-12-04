import * as THREE from "three";
import {
  acceleratedRaycast,
  computeBoundsTree,
  disposeBoundsTree,
} from "three-mesh-bvh";
import { CARVES } from "./layout";
import { floorAt } from "./terrain";

/** Broad-phase world boxes, then BVH triangle sweeps. No per-frame scene traversal. */
export class Navigation {
  private solids: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [];
  private ray = new THREE.Raycaster();
  private delta = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private point = new THREE.Vector3();
  add(mesh: THREE.Mesh) {
    if (!mesh.geometry.boundsTree) computeBoundsTree.call(mesh.geometry);
    mesh.raycast = acceleratedRaycast;
    this.solids.push({
      mesh,
      box: new THREE.Box3().setFromObject(mesh).expandByScalar(0.65),
    });
  }
  resolve(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
    const result = from.clone();
    this.delta.subVectors(to, from);
    // Axis sliding and short substeps avoid tunnelling and preserve movement along walls.
    const steps = Math.max(1, Math.ceil(this.delta.length() / 0.4));
    this.delta.divideScalar(steps);
    for (let i = 0; i < steps; i++)
      for (const axis of ["x", "z", "y"] as const) {
        const distance = Math.abs(this.delta[axis]);
        if (distance < 1e-6) continue;
        this.direction.set(0, 0, 0);
        this.direction[axis] = Math.sign(this.delta[axis]);
        this.ray.set(result, this.direction);
        this.ray.far = distance + 0.65;
        let blocked = false;
        for (const s of this.solids) {
          if (!s.mesh.visible || !this.ray.ray.intersectsBox(s.box)) continue;
          if (
            this.ray
              .intersectObject(s.mesh, false)
              .some((h) => h.distance <= this.ray.far)
          ) {
            blocked = true;
            break;
          }
        }
        if (!blocked) result[axis] += this.delta[axis];
      }
    result.y = THREE.MathUtils.clamp(
      result.y,
      floorAt(result.x, result.z) + 0.95,
      65,
    );
    const radius = Math.hypot(result.x, result.z);
    const cave = CARVES.some(
      (s) => (s.x - result.x) ** 2 + (s.z - result.z) ** 2 < (s.r + 2) ** 2,
    );
    if (radius > 86 && !cave) {
      this.point.set(result.x, 0, result.z).multiplyScalar(86 / radius);
      result.x = this.point.x;
      result.z = this.point.z;
    }
    return result;
  }
  dispose() {
    for (const s of this.solids)
      if (s.mesh.geometry.boundsTree) disposeBoundsTree.call(s.mesh.geometry);
    this.solids = [];
  }
}
