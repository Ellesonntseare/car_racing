import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clubScene} from '../src/engine/ClubModels.js';
import {practiceCars,points,route} from '../src/assets/practice.js';
import {buildCarModel,prepMeshes} from '../src/engine/assets.js';
import {WheelRig} from '../src/engine/WheelRig.js';
import {classifyDriveableMeshes} from '../src/engine/road.js';
import {TrackWorld} from '../src/engine/TrackWorld.js';
import {RacingLine} from '../src/shared/RacingLine.js';
import {RaceDriver} from '../src/shared/RaceDriver.js';
import {LapTracker} from '../src/shared/LapTracker.js';
const root=clubScene('ridge').scene;root.updateMatrixWorld(true);
const meshes=prepMeshes(root),classified=classifyDriveableMeshes(meshes,'ridge');
const world=new TrackWorld(meshes,classified.driveable,{groundMeshes:classified.ground});
for(const car of practiceCars)test(car.name+' finishes a physical lap on Sunset Ridge',()=>{
 const model=buildCarModel(clubScene(car.file).scene,null);
 const rig=new WheelRig(model,car.id);
 assert.equal(rig.wheels.length,4);
 const line=new RacingLine(points),driver=new RaceDriver({line,world,car,profile:rig.profile,keepOnRoad:false});
 const tracker=new LapTracker('ridge',car.id,route.spawn,world,null,route);
 let lap;
 for(let i=0;i<6000&&!lap;i++){
  const prev={...driver.state};driver.step(1/60);
  lap=tracker.update(prev,driver.state,1/60);
 }
 assert.equal(driver.blockedTotal,0);
 assert.ok(lap,'expected credited lap at '+driver.distance+' of '+line.length);
});
