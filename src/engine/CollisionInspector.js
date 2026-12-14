import * as T from 'three';

// Draw only the local collision cells, including geometry hidden by scenery.
export class CollisionInspector{
 constructor(scene){
  this.lines=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
   vertexColors:true,transparent:true,opacity:.7,depthTest:false,depthWrite:false
  }));
  this.lines.frustumCulled=false;
  this.lines.renderOrder=1000;
  scene.add(this.lines);
 }
 update(world,state,last,points=[]){
  const positions=[],colors=[],seen=new Set(),color=new T.Color();
  const edge=(a,b,hex)=>{
   color.setHex(hex);
   positions.push(a.x,a.y+.012,a.z,b.x,b.y+.012,b.z);
   colors.push(color.r,color.g,color.b,color.r,color.g,color.b);
  };
  const x=Math.floor(state.x/world.cellSize),z=Math.floor(state.z/world.cellSize);
  for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
   for(const t of world.cells.get(i+','+j)||[]){
    if(seen.has(t)||Math.abs(t.minY-state.y)>20&&Math.abs(t.maxY-state.y)>20)continue;
    seen.add(t);
    const hex=t===last?0xff00ff:t.wall?0xff3322:t.road?0x44ff55:0xffcd38;
    edge(t.a,t.b,hex);edge(t.b,t.c,hex);edge(t.c,t.a,hex);
   }
  }
  const cos=Math.cos(state.heading),sin=Math.sin(state.heading);
  for(const p of points){
   const x=state.x+p.x*cos+p.z*sin,z=state.z-p.x*sin+p.z*cos;
   const y=world.surface(x,z,state.y,false,true)?.y??state.y;
   edge({x,y,z},{x,y:y+.5,z},0x00bbff);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  this.lines.geometry.dispose();this.lines.geometry=geometry;
 }
 dispose(){
  this.lines.removeFromParent();this.lines.geometry.dispose();this.lines.material.dispose();
 }
}
