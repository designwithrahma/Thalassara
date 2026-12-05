import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree, type ExtendedTriangle, type ShapecastCallbacks } from "three-mesh-bvh";
import { CARVES } from "./layout";
import { floorAt } from "./terrain";

interface Solid {
  mesh: THREE.Mesh; box: THREE.Box3; inverse: THREE.Matrix4;
  matrix: THREE.Matrix4; scale: number; dynamic: boolean;
}
const AXES = ['x','z','y'] as const;
/** Swept camera spheres against BVH triangles, with world-space broad phase. */
export class Navigation {
  private solids: Solid[] = [];
  private delta = new THREE.Vector3();
  private step = new THREE.Vector3();
  private candidate = new THREE.Vector3();
  private localSegment = new THREE.Line3();
  private sweepBox = new THREE.Box3();
  private localBox = new THREE.Box3();
  private scale = new THREE.Vector3();

  add(mesh: THREE.Mesh, dynamic = false) {
    if (!mesh.geometry.boundsTree) computeBoundsTree.call(mesh.geometry);
    mesh.raycast = acceleratedRaycast;
    const solid: Solid = {mesh, box:new THREE.Box3(), inverse:new THREE.Matrix4(),matrix:new THREE.Matrix4(),scale:1,dynamic};
    this.refresh(solid); this.solids.push(solid);
  }
  private refresh(s: Solid) {
    s.mesh.updateWorldMatrix(true,false);
    s.matrix.copy(s.mesh.matrixWorld);
    s.inverse.copy(s.matrix).invert();
    s.mesh.geometry.computeBoundingBox();
    s.box.copy(s.mesh.geometry.boundingBox!).applyMatrix4(s.matrix);
    this.scale.setFromMatrixScale(s.matrix);
    s.scale = Math.min(this.scale.x,this.scale.y,this.scale.z);
  }
  sync() {
    for (const s of this.solids) if(s.dynamic) {
      s.mesh.updateWorldMatrix(true,false);
      if(!s.matrix.equals(s.mesh.matrixWorld)) this.refresh(s);
    }
  }
  private visible(mesh: THREE.Object3D) {
    for(let node:THREE.Object3D|null=mesh;node;node=node.parent) if(!node.visible)return false;
    return true;
  }
  /** Capsule/triangle overlap. Front and back faces both block navigation. */
  private swept(from: THREE.Vector3, to: THREE.Vector3, radius: number, allowEscape: boolean) {
    this.sweepBox.makeEmpty().expandByPoint(from).expandByPoint(to).expandByScalar(radius);
    for(const s of this.solids) {
      if(!this.sweepBox.intersectsBox(s.box) || !this.visible(s.mesh)) continue;
      this.localSegment.start.copy(from).applyMatrix4(s.inverse);
      this.localSegment.end.copy(to).applyMatrix4(s.inverse);
      const r = radius / s.scale;
      this.localBox.makeEmpty().expandByPoint(this.localSegment.start).expandByPoint(this.localSegment.end).expandByScalar(r);
      // The library runtime supports triangle callbacks; its GeometryBVH declaration omits them.
      const callbacks: ShapecastCallbacks & { intersectsTriangle: (triangle: ExtendedTriangle) => boolean } = {
        intersectsBounds: box=>box.intersectsBox(this.localBox),
        intersectsTriangle: triangle=>{
          const distance=triangle.closestPointToSegment(this.localSegment);
          if(distance>=r-1e-4)return false;
          if(!allowEscape)return true;
          const initial=triangle.distanceToPoint(this.localSegment.start);
          // A swimmer touching a wall may slide/retreat, but may not move farther into it.
          return initial>=r-1e-4 || distance<initial-1e-4;
        },
      };
      if(s.mesh.geometry.boundsTree!.shapecast(callbacks)) return true;
    }
    return false;
  }
  insideWorld(p: THREE.Vector3) {
    return Math.hypot(p.x,p.z)<=86 || CARVES.some(s=>(s.x-p.x)**2+(s.z-p.z)**2<(s.r+1)**2 && p.y<12);
  }
  isSafe(p: THREE.Vector3, radius=.55) {
    return [p.x,p.y,p.z].every(Number.isFinite) && p.y<=65 && p.y>=floorAt(p.x,p.z)+Math.max(.95,radius)
      && this.insideWorld(p) && !this.swept(p,p,radius,false);
  }
  segmentClear(from: THREE.Vector3,to: THREE.Vector3,radius=.55) {
    if(this.swept(from,to,radius,false))return false;
    const steps=Math.max(1,Math.ceil(from.distanceTo(to)/1.2));
    for(let i=0;i<=steps;i++) {
      this.candidate.lerpVectors(from,to,i/steps);
      if(this.candidate.y<floorAt(this.candidate.x,this.candidate.z)+Math.max(.95,radius)-.01)return false;
    }
    return true;
  }
  resolve(from: THREE.Vector3,to: THREE.Vector3,radius=.55, boundaries=true): THREE.Vector3 {
    this.sync();
    const result=from.clone();
    this.delta.subVectors(to,from);
    const steps=Math.max(1,Math.ceil(this.delta.length()/.4));
    this.step.copy(this.delta).divideScalar(steps);
    for(let i=0;i<steps;i++)for(const axis of AXES) {
      if(Math.abs(this.step[axis])<1e-7)continue;
      this.candidate.copy(result);this.candidate[axis]+=this.step[axis];
      if(!this.swept(result,this.candidate,radius,true)) result.copy(this.candidate);
    }
    const floor=floorAt(result.x,result.z)+Math.max(.95,radius);
    // Floor correction is swept too; terrain cannot push a swimmer through a low ceiling.
    if(result.y<floor) {
      this.candidate.copy(result).setY(floor);
      if(!this.swept(result,this.candidate,radius,true))result.y=floor;
    }
    result.y=Math.min(result.y,65);
    if(boundaries && !this.insideWorld(result)) {
      result.x=from.x;result.z=from.z;
    }
    return result;
  }
  dispose() {
    for(const s of this.solids)if(s.mesh.geometry.boundsTree)disposeBoundsTree.call(s.mesh.geometry);
    this.solids=[];
  }
}
