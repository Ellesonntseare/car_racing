import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WheelRig} from '../src/engine/WheelRig.js';
import {TrackWorld} from '../src/engine/TrackWorld.js';
import {createVehicleState,vehicleStep,resolveContact} from '../src/shared/physics.js';
import {tyreHit} from '../src/engine/contact.js';

function car(){
 const root=new T.Group(),model=new T.Group(),scaled=new T.Group();
 root.add(model);model.add(scaled);scaled.scale.setScalar(.01);
 model.userData.vehicleAudit={dimensions:[2,1.26,4.75]};
 for(const [i,name] of ['Wheel_Front_L_23','Wheel_Front_R_25','Wheel_Rear_L_27','Wheel_Rear_R_29'].entries()){
  const n=new T.Group();n.name=name;
  n.position.set(i%2?80:-80,35,i<2?-115:144);scaled.add(n);
 }
 return {root,model,rig:new WheelRig(model,'f40')};
}
for(const pitch of [0,.21,-.24])test('scaled wheel pivots touch banked road through braking and acceleration at pitch '+pitch,()=>{
 const {root,model,rig}=car();
 assert.ok(Math.abs(rig.profile.wheelbase-2.59)<1e-6);
 const road=new T.Mesh(new T.PlaneGeometry(100,100));
 road.rotation.set(-Math.PI/2+pitch,0,.09);road.rotateOnWorldAxis(new T.Vector3(0,0,1),.12);road.updateMatrixWorld();
 const world=new TrackWorld([road],[road]);
 const s=world.support(createVehicleState(),1,1,true,rig.profile);
 root.position.y=s.y;root.rotation.set(s.pitch,0,s.roll,'YXZ');
 const normal=world.roadTriangles[0].normal;
 for(const accel of [0,-14,8]){
  rig.animate({...s,longitudinalAccel:accel,yawRate:.45,speed:20},world,root,.1);
  root.updateMatrixWorld();
  for(const w of rig.wheels){
   const p=w.node.getWorldPosition(new T.Vector3());
   assert.ok(Math.abs(Math.abs(normal.dot(p))-w.radius)<.001);
  }
 }
 assert.ok(model.position.y<-.07);
 rig.rest();assert.equal(model.position.y,0);
});
test('short enclosed seams bridge, unguarded edges do not',()=>{
 const surface=x=>Math.abs(x)>.04?{y:0}:null;
 assert.ok(tyreHit({surface},0,0,0,true));
 assert.equal(tyreHit({surface:x=>x<0?{y:0}:null},0,0,0,true),null);
});
test('loose surfaces reduce acceleration and mixed contact blends continuously',()=>{
 function speed(tyres){const state={...createVehicleState(),tyres};vehicleStep(state,{throttle:1});return state.speed;}
 const loose=speed(['sand']),road=speed(['asphalt']),mixed=speed(['asphalt','sand']);
 assert.ok(loose<mixed&&mixed<road);
});
test('direct impact rebounds while grazing preserves forward motion',()=>{
 for(const x of [0,1]){
  const state={...createVehicleState(),speed:22,sideSlip:2,yawRate:0};
  resolveContact(state,{blocked:true,impact:{normal:{x,z:1-x}}});
  assert.ok(x?state.speed>20:state.speed<0&&state.speed>-4);
 }
});
