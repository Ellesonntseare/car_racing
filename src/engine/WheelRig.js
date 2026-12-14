import * as THREE from 'three';
import { vehicleProfile,tyreHit } from './contact.js';
import { ownResources } from './assets.js';

const WHEELS={
 f40:['Wheel_Front_L_23','Wheel_Front_R_25','Wheel_Rear_L_27','Wheel_Rear_R_29'],
 f296:['Wheel_Front_L_59','Wheel_Front_R_61','Wheel_Rear_L_63','Wheel_Rear_R_65'],
 nascar:['DEF-WheelFtL_Car_Rig','DEF-WheelFtR_Car_Rig','DEF-WheelBkL_Car_Rig','DEF-WheelBkR_Car_Rig'],
 bentley:['3DWheel_Front_L','3DWheel_Front_R','3DWheel_Rear_L','3DWheel_Rear_R'],
 ccxr:['ccxWHEEL_LF_SUB4','ccxWHEEL_RF_SUB4','ccxWHEEL_LR_SUB4','ccxWHEEL_RR_SUB4']
};
const UP=new THREE.Vector3(0,1,0),AXLE=new THREE.Vector3(1,0,0);

// AMG's exporter combined all four tires into one mesh. Split its original
// indexed triangles by wheel position, retaining the supplied UVs/material.
export function splitAmgTires(model){
 const visual=model.userData.redlineVisual,source=visual.getObjectByName('Object_222');
 if(!source?.isMesh)return [];
 visual.updateMatrixWorld(true);
 const relative=new THREE.Matrix4().copy(visual.matrixWorld).invert().multiply(source.matrixWorld);
 const original=source.geometry.clone().applyMatrix4(relative),attr=original.attributes.position,index=original.index;
 const sets=[[],[],[],[]],a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(let i=0;i<(index?.count||attr.count);i+=3){
  const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
  a.fromBufferAttribute(attr,ids[0]);b.fromBufferAttribute(attr,ids[1]);c.fromBufferAttribute(attr,ids[2]);
  const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3;
  sets[(z<0?0:2)+(x<0?0:1)].push(...ids);
 }
 const nodes=[];
 for(let i=0;i<4;i++){
  if(!sets[i].length)continue;
  const geometry=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(original.attributes)){
   const values=new attribute.array.constructor(sets[i].length*attribute.itemSize);
   for(let j=0;j<sets[i].length;j++)for(let k=0;k<attribute.itemSize;k++)values[j*attribute.itemSize+k]=attribute.getComponent(sets[i][j],k);
   geometry.setAttribute(name,new THREE.BufferAttribute(values,attribute.itemSize,attribute.normalized));
  }
  geometry.computeBoundingBox();
  const center=geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-center.x,-center.y,-center.z);
  const node=new THREE.Group(),tire=new THREE.Mesh(geometry,source.material);
  ownResources(tire,geometry);
  tire.castShadow=source.castShadow;tire.receiveShadow=source.receiveShadow;
  node.position.copy(center);node.add(tire);visual.add(node);nodes.push(node);
 }
 source.removeFromParent();original.dispose();return nodes;
}

export class WheelRig {
 constructor(model,carId){
  this.model=model;this.carId=carId;this.wheels=[];this.lastAngle=0;
  const visual=model.userData.redlineVisual;
  let nodes=carId==='amg'?splitAmgTires(model):WHEELS[carId]?.map(name=>model.getObjectByName(name))||[];
  if(carId.startsWith('club'))nodes=[-1,1].flatMap(end=>[-1,1].map(side=>model.getObjectByName('axle'+side+':'+end)));
  if(carId==='ccxr'){
   // The imported CCXR tire groups share a distant parent origin. Give each
   // group a pivot at its actual axle, preserving its world transform.
   visual.updateMatrixWorld(true);
   nodes=nodes.map(node=>{
    if(!node)return null;
    const center=new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
    const pivot=new THREE.Group();pivot.position.copy(visual.worldToLocal(center.clone()));visual.add(pivot);pivot.attach(node);return pivot;
   });
  }
  model.updateMatrixWorld(true);
  const modelQ=model.getWorldQuaternion(new THREE.Quaternion()).invert();
  nodes.forEach((node,i)=>{
   if(!node)return;
   const world=model.worldToLocal(node.getWorldPosition(new THREE.Vector3()));
   const localQ=modelQ.clone().multiply(node.getWorldQuaternion(new THREE.Quaternion())).invert();
   // Convert metres along the vehicle up-axis into the imported node's
   // parent units. Exporters may store positions in cm or scaled bones.
   const toParent=node.parent.matrixWorld.clone().invert().multiply(model.matrixWorld);
   const axisSpin=AXLE.clone().applyQuaternion(localQ).normalize();
   const axisSteer=UP.clone().applyQuaternion(localQ).normalize();
   const axisLift=new THREE.Vector3().setFromMatrixColumn(toParent,1);
   this.wheels.push({node,front:world.z<0,x:world.x,z:world.z,y:world.y,
    radius:world.y>=.26&&world.y<=.46?world.y:(carId==='bentley'?.37:carId==='ccxr'&&i>=2?.38:.35),
    axisSpin,axisSteer,axisLift,baseQ:node.quaternion.clone(),basePos:node.position.clone(),travel:0});
  });
  this.profile=vehicleProfile(model,this.wheels);
  this.spin=new THREE.Quaternion();this.turn=new THREE.Quaternion();
  this.baseWorld=new THREE.Vector3();this.centerNow=new THREE.Vector3();
  this.pitch=0;this.roll=0;this.heave=0;
 }
 rest(){
  this.model.position.y=0;this.model.rotation.set(0,0,0);
  this.pitch=this.roll=this.heave=0;
  for(const w of this.wheels){w.node.position.copy(w.basePos);w.node.quaternion.copy(w.baseQ);}
 }
 animate(state,track,carRoot,dt){
  // Keep the simulation datum for saved laps and online poses. Remove its
  // 8 cm clearance from the already floor-normalized visual model.
  if(track&&carRoot!==this.model){
   const limit=THREE.MathUtils.clamp;
   const spring=1-Math.exp(-10*dt);
   const accel=limit(state.longitudinalAccel||0,-15,15);
   const lateral=limit((state.yawRate||0)*(state.speed||0),-15,15);
   this.pitch+=(accel*.00165-this.pitch)*spring;
   this.roll+=(lateral*.002-this.roll)*spring;
   this.heave+=(-Math.abs(accel)*.0009-this.heave)*spring;
   this.model.position.y=-.08+this.heave;
   this.model.rotation.set(this.pitch,0,this.roll,'YXZ');
  }
  if(!this.wheels.length)return;
  const angle=state.wheelAngle||0,steer=state.steer||0;
  // Contact locations use the vehicle's matrix, not its wheel descendants.
  // Updating a detailed car hierarchy once per wheel repeated hundreds of
  // unrelated mesh/bone updates for every nearby vehicle on every frame.
  if(track){carRoot.updateWorldMatrix(true,false);this.model.updateWorldMatrix(false,false);}
  // Derive the four world contact locations from the authored wheel pivots.
  // Their original Y can differ slightly between front and rear tires.
  for(const wheel of this.wheels){
   const node=wheel.node;
   const spin=this.spin.setFromAxisAngle(wheel.axisSpin,angle*(.35/wheel.radius));
   const turn=this.turn.setFromAxisAngle(wheel.axisSteer,wheel.front?-steer*.35:0);
   node.quaternion.copy(wheel.baseQ).multiply(turn).multiply(spin);
   node.position.copy(wheel.basePos);
   if(track){
    const baseWorld=this.baseWorld.set(wheel.x,0,wheel.z).applyMatrix4(carRoot.matrixWorld);
    const hit=tyreHit(track,baseWorld.x,baseWorld.z,state.y,true);
    const centerNow=this.centerNow.set(wheel.x,wheel.y,wheel.z).applyMatrix4(this.model.matrixWorld);
    // Solve along suspension travel, with no lag on the tyre itself.
    // Use the road plane so the tyre is tangent even on a bank.
    const n=hit?.normal||UP,up=this.model.matrixWorld.elements;
    const projection=n.x*up[4]+n.y*up[5]+n.z*up[6];
    const separation=n.x*(centerNow.x-baseWorld.x)+n.y*(centerNow.y-(hit?.y??baseWorld.y-.08))+n.z*(centerNow.z-baseWorld.z);
    const delta=Math.abs(projection)>.35?(Math.sign(n.y)*wheel.radius-separation)/projection:0;
    wheel.travel=THREE.MathUtils.clamp(delta,-.22,.22);
    node.position.copy(wheel.basePos).addScaledVector(wheel.axisLift,wheel.travel);
   }
  }
  this.lastAngle=angle;
 }
}
