import * as T from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TrackWorld} from '../src/engine/TrackWorld.js';
const start={x:0,y:.08,z:0,heading:0};
function setup(change){
 const road=new T.Mesh(new T.PlaneGeometry(20,60));
 road.rotation.x=-Math.PI/2;road.updateMatrixWorld();
 const wall=new T.Mesh(new T.PlaneGeometry(8,4));
 wall.name='bridge rail';wall.position.set(0,2,-5);
 const parent=new T.Group();parent.add(wall);change(wall);parent.updateMatrixWorld();
 const world=new TrackWorld([road,wall],[road]);
 wall.visible=false; // distance culling after construction
 return world.move(start,{...start,z:-15});
}
for(const [name,change] of Object.entries({
 hidden:m=>m.visible=false,parent:m=>m.parent.visible=false,material:m=>m.material.visible=false,
 transparent:m=>{m.material.transparent=true;m.material.opacity=0;},
 excluded:m=>m.userData.collision=false,
 grouped:m=>{m.geometry.addGroup(0,6,0);m.material.visible=false;m.material=[m.material];}
}))test('clear path through '+name+' scenery',()=>assert.equal(setup(change).blocked,false));
test('explicit hidden proxies, opaque geometry and cutout fences remain solid after culling',()=>{
 for(const fn of [m=>{m.visible=false;m.userData.collision=true;},()=>{},m=>m.material.alphaTest=.5]){
  const hit=setup(fn);assert.equal(hit.impact.mesh,'bridge rail');assert.ok(hit.blocked);
 }
});
test('a pitched car hits a raised beam above the flat roof limit',()=>{
 const m=new T.Mesh(new T.PlaneGeometry(2,.1));m.position.set(0,1.45,-2);m.updateMatrixWorld();
 const w=new TrackWorld([m],[]);
 assert.equal(w.blocked({...start,y:0}),false);
 assert.equal(w.blocked({...start,y:0,pitch:.2}),true);
});
