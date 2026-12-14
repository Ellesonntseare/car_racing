import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {points,practiceCars} from '../assets/practice.js';

const material=(color,metalness=.12,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
function add(parent,geometry,mat,x=0,y=0,z=0,name=''){
 const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);m.name=name;parent.add(m);return m;
}
function box(parent,mat,x,y,z,w,h,d,r=0,name=''){
 return add(parent,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),mat,x,y,z,name);
}
function light(color){return new T.MeshBasicMaterial({color,side:T.DoubleSide});}

// Original club coupe. Its four axle groups are also the physics probes.
function coupe(index){
 const g=new T.Group(),paint=material(practiceCars[index].accent,.65,.27),rubber=material(0x111218),trim=material(0x212531,.35,.34);
 const glass=material(0x172839,.48,.17),alloy=material(0xc0c9cf,.84,.24);
 const red=light(0xff1a32),white=light(0xfff6dc);
 box(g,trim,0,.24,0,1.94,.22,4.75,.09);
 box(g,paint,0,.56,0,2,.58,4.62,.22,'body');
 box(g,paint,0,.78,-1.39,1.86,.18,1.65,.085,'body hood').rotation.x=-.09;
 box(g,glass,0,.995,.16,1.68,.64,2.45,.31,'glass');
 box(g,paint,0,1.285,.27,1.32,.105,1.25,.05,'body roof');
 box(g,trim,0,.57,2.27,1.85,.31,.105,.04);
 box(g,red,0,.64,2.331,1.72,.047,.018);
 box(g,trim,0,.39,-2.27,1.24,.2,.15,.05);
 for(const side of [-1,1]){
  box(g,white,side*.71,.65,-2.25,.4,.09,.12,.04);
  box(g,red,side*.69,.56,2.33,.37,.045,.018);
  box(g,trim,side*.99,.96,-.53,.28,.105,.19,.05);
  box(g,paint,side*.8,1.025,.56,.065,.52,.16,.03,'body pillar').rotation.x=.25;
  box(g,trim,side*.62,.84,1.97,.065,.38,.12);
  const exhaust=add(g,new T.CylinderGeometry(.085,.085,.21,18),alloy,side*.63,.25,2.27);
  exhaust.rotation.x=Math.PI/2;
  for(const end of [-1,1]){
   const axle=new T.Group();axle.name='axle'+side+':'+end;
   axle.position.set(side*.925,.365,end*(1.43-index*.045));g.add(axle);
   add(axle,new T.CylinderGeometry(.365,.365,.27,36),rubber).rotation.z=Math.PI/2;
   add(axle,new T.CylinderGeometry(.274,.274,.28,36),trim).rotation.z=Math.PI/2;
   add(axle,new T.TorusGeometry(.256,.018,8,36),alloy,side*.144,0,0,'rim').rotation.y=Math.PI/2;
   for(let k=0;k<5;k++)box(axle,alloy,side*.146,0,0,.025,.495,.032,0,'rim').rotation.x=k*Math.PI/5;
   add(axle,new T.CylinderGeometry(.065,.065,.31,18),red,0,0,0,'caliper').rotation.z=Math.PI/2;
  }
 }
 for(let i=-3;i<=3;i++)box(g,trim,i*.13,.19,2.26,.032,.185,.215);
 box(g,index===1?paint:trim,0,1.045,1.96,2.08,.069,.33,.03,'wing');
 for(const side of [-1,1])box(g,trim,side*1.025,1.045,1.96,.038,.17,.36);
 return g;
}

function circuit(){
 const root=new T.Group(),n=points.length;
 const at=(i,offset,h)=>{
  const [x,y,z]=points[i%n],a=points[(i+n-1)%n],b=points[(i+1)%n];
  const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
  return [x-dz/l*offset,y+h,z+dx/l*offset];
 };
 function ribbon(name,color,left,right,bottom=0,top=bottom,cycle=1,phase=0){
  const coords=[],indices=[];
  for(let i=phase;i<n;i+=cycle){
   const j=coords.length/3;
   coords.push(...at(i,left,bottom),...at(i,right,top),...at(i+1,left,bottom),...at(i+1,right,top));
   indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const m=add(root,geo,material(color),0,0,0,name);
  if(name==='paint')m.userData.collision=false;
 }
 ribbon('asphalt',0x343746,-7,7);
 ribbon('paint',0xeac87d,-.075,.075,.012,.012,3);
 const trunk=new T.CylinderGeometry(.18,.32,3,6),wood=material(0x39232b);
 const pine=new T.ConeGeometry(2.3,8,7),leaf=material(0x154743);
 for(const s of [-1,1]){
  const strip=(name,c,a,b,h=0,step=1,phase=0)=>ribbon(name,c,s>0?a:-b,s>0?b:-a,h,h,step,phase);
  strip('grass',0x53683e,7,32);
  strip('paint',0xffffff,6.6,7,.014,2);
  strip('paint',0xf14b3c,6.6,7,.014,2,1);
  strip('paint',0xffecd8,6.45,6.54,.015);
  ribbon('guardrail',0xadb7c8,11*s,11*s,.18,.91);
  strip('paint',0xff6c43,10.93,11.08,.92);
  for(let i=0;i<n;i+=3){
   const [x,y,z]=at(i,s*(16+(i*17%13)),0);
   add(root,trunk,wood,x,y+1.5,z,'tree');
   add(root,pine,leaf,x,y+5,z,'tree canopy').userData.collision=false;
  }
 }
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12;
  add(root,new T.ConeGeometry(65,42+i%5*15,7),material(i%2?0x6d6078:0x524c69),
   Math.cos(a)*310,0,Math.sin(a)*310,'vista').userData.collision=false;
 }
 const dark=material(0x171825),orange=light(0xff5124);
 for(const x of [150,168])box(root,dark,x,11,0,.55,7,.6,0,'gate');
 box(root,dark,159,14.45,0,19,1.2,.65,0,'gate');
 for(let i=-3;i<=3;i++)box(root,orange,159+i*1.45,14.45,0,.78,.55,.69);
 box(root,light(0xffffff),159,8.018,0,13,.018,.28).userData.collision=false;
 return root;
}
const scenes=new Map();
export function clubScene(file){
 if(scenes.has(file))return scenes.get(file);
 let scene;
 if(file==='ridge')scene=circuit();
 else if(/^club[012]$/.test(file))scene=coupe(Number(file.at(-1)));
 else if(file==='club-garage'){
  scene=new T.Group();box(scene,material(0x333747),0,-.05,0,40,.1,40,0,'floor');
  for(const x of [-15,5])box(scene,light(0xff544f),x,.02,0,.09,.01,40);
 }else if(file==='club-nos'){
  scene=new T.Group();add(scene,new T.CylinderGeometry(.2,.2,.8,20),material(0x149dff,.66,.3));
  box(scene,light(0x94fffc),0,.44,0,.19,.14,.19);
 }else return null;
 const value={scene,animations:[]};scenes.set(file,value);return value;
}
