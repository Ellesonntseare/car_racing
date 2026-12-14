import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SceneChunks,vehicleDetail,Quality} from '../src/engine/Performance.js';

test('camera excludes distant scenery and repeated static props render in one batch',()=>{
 const root=new T.Group(),geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
 for(const x of [1,4,8,1000]){
  const m=new T.Mesh(geometry,material);m.position.x=x;root.add(m);
 }
 const far=root.children[3];root.updateMatrixWorld();
 const chunks=new SceneChunks(root.children.slice(),root);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(1,0,0),0,12);
 const hits=chunks.near(ray);
 assert.equal(hits.length,1);assert.equal(hits[0].count,3);
 assert.ok(ray.intersectObjects(hits,false).length);
 chunks.update(0,0,250);assert.equal(far.visible,false);
 chunks.update(1000,0,250);assert.ok(far.visible);
});
test('distant trim and shadows return when the player approaches',()=>{
 const model=new T.Group(),trim=new T.Mesh(new T.BoxGeometry(.05,.05,.05));
 model.add(trim);trim.castShadow=true;
 const detail=vehicleDetail(model);detail(180);assert.ok(!trim.visible&&!trim.castShadow);
 detail(2);assert.ok(trim.visible&&trim.castShadow);
});
test('quality scales down and recovers only after sustained frame time changes',()=>{
 const q=new Quality();q.sample(2);assert.equal(q.level,0);
 for(let i=0;i<95;i++)q.sample(1/30);
 assert.equal(q.level,1);
 for(let i=0;i<185;i++)q.sample(1/60);
 assert.equal(q.level,0);
});
