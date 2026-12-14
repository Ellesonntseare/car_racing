import {RACING_LINES,RACING_ROUTES} from './racingLines.js';
import {RacingLine} from '../shared/RacingLine.js';
export const practice=typeof location!=='undefined'&&new URLSearchParams(location.search).has('originals')===false;
export const practiceCars=['Ember','Glacier','Volt'].map((name,i)=>({
 id:'club'+i,name:name+' GT',maker:'Redline Club',file:'club'+i,modelHeading:0,
 topSpeed:265+10*i,acceleration:8+i*.25,handling:9-i*.3,brake:8,accent:['#ff3422','#18baff','#ffcd23'][i],
 drive:{gears:6,idle:900,redline:7850,peak:5500,response:1,shift:.21}
}));
export const circuit={id:'ridge',name:'Sunset Ridge',file:'ridge',span:500,kind:'Practice',
 detail:'An original hillside circuit with sweeping bends and elevation changes.',climate:'Dusk'};
export const points=Array.from({length:240},(_,i)=>{
 const a=i*Math.PI/120;
 return [135*Math.cos(a)+24*Math.cos(2*a),8+6*Math.sin(2*a),-180*Math.sin(a)];
});
const line=new RacingLine(points);
export const route={points,spawn:line.sample(0),checkpoints:[.2,.4,.6,.8].map(f=>({...line.sample(f*line.length),distance:f*line.length}))};
export function registerPractice(){
 RACING_LINES.ridge=points;RACING_ROUTES.ridge=route;
}
