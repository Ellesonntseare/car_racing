import * as T from 'three';
import {ownResources} from './assets.js';
import {invisible} from './contact.js';

const SIZE=64;
const key=(x,z)=>Math.floor(x/SIZE)+','+Math.floor(z/SIZE);
const cell=(x,z)=>({x:(Math.floor(x/SIZE)+.5)*SIZE,z:(Math.floor(z/SIZE)+.5)*SIZE,items:[],radius:0,active:true});

// Keep map physics resident. Switch whole render chunks and use the same
// spatial bounds for short camera rays. Large scenery stays in its own list.
export class SceneChunks{
 constructor(meshes,root){
  this.chunks=new Map();this.large=[];this.candidates=[];
  const bounds=new T.Box3(),center=new T.Vector3(),size=new T.Vector3();
  for(const mesh of meshes){
   if(!mesh.visible||invisible(mesh.material))continue;
   let hidden=false;
   for(let n=mesh.parent;n&&n!==root;n=n.parent)if(!n.visible)hidden=true;
   if(hidden)continue;
   bounds.setFromObject(mesh);bounds.getCenter(center);bounds.getSize(size);
   const radius=Math.hypot(size.x,size.z)/2;
   const {x,z}=center;
   if(radius>SIZE||!Number.isFinite(radius)){this.large.push(mesh);continue;}
   const id=key(x,z),chunk=this.chunks.get(id)||cell(x,z);
   chunk.radius=Math.max(chunk.radius,Math.hypot(x-chunk.x,z-chunk.z)+radius);
   chunk.items.push(mesh);this.chunks.set(id,chunk);
  }
  for(const chunk of this.chunks.values())batch(chunk,root);
 }
 update(x,z,range){
  for(const c of this.chunks.values()){
   const active=(x-c.x)**2+(z-c.z)**2<=(range+c.radius)**2;
   if(c.active===active)continue;
   c.active=active;
   for(const mesh of c.items)mesh.visible=active;
  }
 }
 near(raycaster){
  const {x,z}=raycaster.ray.origin,r=raycaster.far;
  const out=this.candidates;out.length=0;
  for(const mesh of this.large)out.push(mesh);
  const span=Math.ceil((r+SIZE)/SIZE);
  for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++){
   const c=this.chunks.get(key(x+i*SIZE,z+j*SIZE));
   if(c&&(x-c.x)**2+(z-c.z)**2<=(r+c.radius)**2)for(const m of c.items)out.push(m);
  }
  return out;
 }
}

function batch(chunk,root){
 const groups=new Map();
 for(const m of chunk.items){
  if(m.children.length||m.isSkinnedMesh||m.isInstancedMesh||m.morphTargetInfluences||
     Array.isArray(m.material)||m.material.transparent||m.matrixWorld.determinant()<=0)continue;
  const id=[m.geometry.uuid,m.material.uuid,m.castShadow,m.receiveShadow,m.renderOrder].join('/');
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(m);
 }
 const remove=new Set();
 for(const entries of groups.values()){
  if(entries.length<3)continue;
  const first=entries[0],instance=new T.InstancedMesh(first.geometry,first.material,entries.length);
  const inverse=root.matrixWorld.clone().invert();
  entries.forEach((m,i)=>{
   instance.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
   m.visible=false;remove.add(m);
  });
  instance.castShadow=first.castShadow;instance.receiveShadow=first.receiveShadow;
  instance.renderOrder=first.renderOrder;
  root.add(instance);instance.updateMatrixWorld(true);ownResources(instance,instance);
  chunk.items.push(instance);
 }
 chunk.items=chunk.items.filter(m=>!remove.has(m));
}

export function vehicleDetail(model){
 const parts=[];
 model.updateMatrixWorld(true);
 model.traverseVisible(m=>{
  if(!m.isMesh||m.children.length||m.isSkinnedMesh)return;
  if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
  const radius=m.geometry.boundingSphere.radius*m.matrixWorld.getMaxScaleOnAxis();
  parts.push({m,radius,shadow:m.castShadow});
 });
 let level=-1;
 return distance=>{
  const next=distance<22?0:distance<60?1:distance<135?2:3;
  if(next===level)return;
  level=next;
  for(const {m,radius,shadow} of parts){
   m.visible=radius>=[0,.055,.14,.26][level];
   m.castShadow=shadow&&level<2;
  }
 };
}

export class Quality{
 constructor(){this.level=0;this.time=0;this.frames=0;}
 sample(dt){
  if(dt<=0||dt>.25)return false;
  this.time+=dt;this.frames++;
  if(this.time<3)return false;
  const fps=this.frames/this.time,prior=this.level;
  this.frames=this.time=0;
  if(fps<42)this.level=Math.min(2,this.level+1);
  if(fps>56)this.level=Math.max(0,this.level-1);
  return prior!==this.level;
 }
}
