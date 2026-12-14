import {LoadingManager} from 'three';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import basisJS from 'three/addons/libs/basis/basis_transcoder.js?url';
import basisWasm from 'three/addons/libs/basis/basis_transcoder.wasm?url';
import {configureTextures} from './assets.js';

export function initTextures(renderer){
 const manager=new LoadingManager();
 manager.setURLModifier(path=>path==='basis_transcoder.js'?basisJS:path==='basis_transcoder.wasm'?basisWasm:path);
 const decoder=new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer);
 configureTextures(decoder);
 return decoder;
}
