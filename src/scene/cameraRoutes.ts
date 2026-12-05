import * as THREE from 'three';
import type { Navigation } from './navigation';
import { floorAt } from './terrain';

/** On-demand visibility graph. No camera tween is allowed to cut through a solid. */
export class CameraRoutes {
  private anchors: THREE.Vector3[] = [];
  constructor(private navigation: Navigation) {}
  setAnchors(anchors: THREE.Vector3[]) {
    const grid:THREE.Vector3[]=[];
    for(let x=-80;x<=80;x+=20) for(let z=-80;z<=80;z+=20) {
      if(Math.hypot(x,z)>85)continue;
      const floor=floorAt(x,z)+1;
      for(const y of [4,12,24,40,60]) if(y>=floor)grid.push(new THREE.Vector3(x,y,z));
    }
    this.anchors=[...anchors.map(p=>p.clone()),...grid];
  }
  plan(from:THREE.Vector3,desired:THREE.Vector3):THREE.Vector3[]|null {
    this.navigation.sync();
    let to=desired.clone();
    if(!this.navigation.isSafe(to)) {
      // Inspection framing may point into a pillar. Keep the subject, find nearby clear water.
      let found=false;
      for(const radius of [1,2,4,6]) {
        for(let i=0;i<16;i++) {
          const p=desired.clone().add(new THREE.Vector3(Math.cos(i*Math.PI/8)*radius,1,Math.sin(i*Math.PI/8)*radius));
          if(this.navigation.isSafe(p)){to=p;found=true;break;}
        }
        if(found)break;
      }
      if(!found)return null;
    }
    if(this.navigation.segmentClear(from,to))return [from.clone(),to];
    const nodes=[from.clone(),to,...this.anchors];
    const open=new Set([0]);const cost=new Map([[0,0]]);const previous=new Map<number,number>();
    const edgeCache=new Map<string,boolean>();
    let iterations=0;
    while(open.size && iterations++<nodes.length) {
      let current=-1,best=Infinity;
      for(const index of open) {
        const score=cost.get(index)!+nodes[index].distanceTo(to);
        if(score<best){best=score;current=index;}
      }
      if(current===1) {
        const route:THREE.Vector3[]=[];let p=1;
        while(p!==0){route.unshift(nodes[p]);p=previous.get(p)!;}route.unshift(nodes[0]);
        // Remove unnecessary bends, but only when the entire swept segment is clear.
        for(let i=0;i<route.length-2;i++) {
          for(let j=route.length-1;j>i+1;j--)if(this.navigation.segmentClear(route[i],route[j])){route.splice(i+1,j-i-1);break;}
        }
        return route;
      }
      open.delete(current);
      const neighbors=nodes.map((point,index)=>({index,d:point.distanceTo(nodes[current])}))
        .filter(v=>v.index!==current && v.d<38).sort((a,b)=>a.d-b.d).slice(0,30);
      // The destination must not get dropped just because a dense cave has many closer samples.
      if(current!==1 && nodes[current].distanceTo(to)<65 && !neighbors.some(v=>v.index===1))neighbors.push({index:1,d:nodes[current].distanceTo(to)});
      for(const {index,d} of neighbors) {
        const next=cost.get(current)!+d;
        if(next>=(cost.get(index)??Infinity))continue;
        const key=[Math.min(index,current),Math.max(index,current)].join(':');
        let clear=edgeCache.get(key);
        if(clear===undefined){clear=this.navigation.segmentClear(nodes[current],nodes[index]);edgeCache.set(key,clear);}
        if(!clear)continue;
        previous.set(index,current);cost.set(index,next);open.add(index);
      }
    }
    return null;
  }
}
