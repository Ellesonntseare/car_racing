// Only inspect authored visibility at import. Runtime distance culling must
// never make a physical wall disappear. GLTF extras can override either way.
export function collisionMode(mesh){
 let hidden=false,forced=false;
 for(let n=mesh;n;n=n.parent){
  if(n.userData?.collision===false)return 'skip';
  forced ||= n.userData?.collision===true;
  hidden ||= n.visible===false;
  if(n.userData?.mapRoot)break;
 }
 return forced?'solid':hidden?'skip':'auto';
}
export function invisible(material){
 return material?.visible===false || (material?.opacity===0 && (material.transparent||material.alphaTest>0));
}
export function terrain(mesh,material){
 const name=mesh.name+' '+(material?.name||'');
 if(/sand/i.test(name))return 'sand';
 if(/grass|lawn/i.test(name))return 'grass';
 if(/gravel|pebble/i.test(name))return 'gravel';
 if(/mud|dirt|soil/i.test(name))return 'dirt';
 if(/asphalt|tarmac|pavement|kerb|curb|concrete/i.test(name))return 'asphalt';
 return 'shoulder';
}

export function vehicleProfile(model,wheels){
 const [width,height,length]=model.userData.vehicleAudit?.dimensions||[2.1,1.3,4.75];
 const axle=front=>wheels.filter(w=>w.front===front).sort((a,b)=>a.x-b.x);
 const f=axle(true),r=axle(false);
 let points=[...f,...r].map(w=>({x:w.x,z:w.z}));
 if(f.length!==2||r.length!==2||f[0].x>=0||f[1].x<=0||r[0].x>=0||r[1].x<=0||
    points.some(p=>Math.abs(p.x)>width*.55||Math.abs(p.z)>length*.5||Math.abs(p.z)<.45)){
  points=[-1,1].flatMap(end=>[-1,1].map(side=>({x:side*width*.38,z:end*length*.285})));
 }
 const [fl,fr,rl,rr]=points;
 const front=(fl.z+fr.z)/2,rear=(rl.z+rr.z)/2;
 return {points,front,rear,wheelbase:rear-front,halfWidth:width/2,halfLength:length/2,height};
}

// Bridge only tiny cracks bounded by matching surfaces. Never extrapolate
// beyond the last supported point at the edge of a cliff.
export function tyreHit(world,x,z,y,ground){
 const hit=world.surface(x,z,y,false,ground);
 if(hit)return hit;
 for(let axis=0;axis<2;axis++){
  const dx=axis===0?.095:0,dz=axis===1?.095:0;
  const a=world.surface(x-dx,z-dz,y,false,ground);
  if(!a)continue;
  const b=world.surface(x+dx,z+dz,y,false,ground);
  if(b&&Math.abs(a.y-b.y)<.12)return {...a,y:(a.y+b.y)/2};
 }
 return null;
}
export function wheelSupport(world,pose,profile,ground){
 const cos=Math.cos(pose.heading),sin=Math.sin(pose.heading);
 const hits=[];
 for(const p of profile.points){
  const hit=tyreHit(world,pose.x+cos*p.x+sin*p.z,pose.z-sin*p.x+cos*p.z,pose.y,ground);
  if(!hit)return null;
  hits.push(hit);
 }
 const [a,b,c,d]=hits,[fl,fr,rl,rr]=profile.points;
 const front=(a.y+b.y)/2,rear=(c.y+d.y)/2;
 const rise=(front-rear)/profile.wheelbase;
 const bank=((b.y-a.y)/(fr.x-fl.x)+(d.y-c.y)/(rr.x-rl.x))/2;
 const y=front+rise*profile.front;
 if(Math.abs(rise)>1.05||Math.abs(bank)>.85||Math.abs(a.y-b.y-c.y+d.y)>.85)return null;
 const mid=tyreHit(world,pose.x,pose.z,pose.y,ground);
 if(!mid||Math.abs(mid.y-y)>.42)return null;
 return {y:y+.08,pitch:Math.atan(rise),roll:Math.atan(bank/Math.hypot(1,rise)),
  surfaceType:mid.surfaceType,tyres:hits.map(h=>h.surfaceType)};
}
