import { pipeline, env } from './vendor/transformers.min.js';
import {buildSemanticIndex,loadLocalExtractor} from './sam-b-local-semantic.mjs';
// Same-origin assets only. Questions are never sent over the network.
env.allowRemoteModels=false;
env.allowLocalModels=true;
env.localModelPath=new URL('./models/',import.meta.url).href;
env.useBrowserCache=true;
env.backends.onnx.wasm.numThreads=1;
env.backends.onnx.wasm.wasmPaths=new URL('./vendor/',import.meta.url).href;
let model,index;
self.onmessage=async ({data})=>{
  const {id,type}=data??{};
  try {
    if(type==='init'){
      if(!model)model=await loadLocalExtractor(pipeline,'wasm',e=>{if(e.status==='progress')self.postMessage({id,type:'progress',progress:Math.round(e.progress??0),file:e.file??''})});
      index=await buildSemanticIndex(model,data.records);
      self.postMessage({id,type:'ready'});
    }else if(type==='match'){
      if(!index)throw new Error('Local semantic matcher has not been enabled.');
      self.postMessage({id,type:'result',result:await index.match(data.query)});
    }else if(type==='close'){
      if(model)await model.dispose();model=undefined;index=undefined;self.postMessage({id,type:'closed'});self.close();
    }else throw new Error('Unknown worker action.');
  }catch(e){self.postMessage({id,type:'error',message:String(e?.message??'Local model unavailable').slice(0,200)});}
};
