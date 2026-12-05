import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {CameraRoutes} from '../../src/scene/cameraRoutes';
import {Navigation} from '../../src/scene/navigation';

describe('camera route planning',()=>{
  it('routes around a solid instead of interpolating through it',()=>{
    const navigation=new Navigation();
    const wall=new THREE.Mesh(new THREE.BoxGeometry(2,15,20));wall.position.y=7.5;wall.updateMatrixWorld();navigation.add(wall);
    const routes=new CameraRoutes(navigation);routes.setAnchors([new THREE.Vector3(-5,6,14),new THREE.Vector3(5,6,14)]);
    const from=new THREE.Vector3(-8,6,0),to=new THREE.Vector3(8,6,0);
    expect(navigation.segmentClear(from,to)).toBe(false);
    const path=routes.plan(from,to)!;expect(path.length).toBeGreaterThan(2);
    expect(path.slice(1).every((p,i)=>navigation.segmentClear(path[i],p))).toBe(true);navigation.dispose();
  });
  it('declines an unreachable destination rather than crossing an enclosing wall',()=>{
    const navigation=new Navigation();
    const box=new THREE.Mesh(new THREE.BoxGeometry(10,10,10));box.position.y=8;box.updateMatrixWorld();navigation.add(box);
    const routes=new CameraRoutes(navigation);routes.setAnchors([]);
    expect(routes.plan(new THREE.Vector3(0,8,20),new THREE.Vector3(0,8,0))).toBeNull();navigation.dispose();
  });
});
