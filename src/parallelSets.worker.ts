import {ParallelSetsEngine,type GraphRequest} from './parallelSetsEngine';
import type {Recipe} from './data';
let engine:ParallelSetsEngine;
type BuildMessage={type:'build';id:number;request:GraphRequest};
let queued:BuildMessage|undefined,scheduled=false;
self.onmessage=(event:MessageEvent<{type:'init';recipes:Recipe[]}|{type:'build';id:number;request:GraphRequest}>)=>{
 const message=event.data;
 if(message.type==='init'){engine=new ParallelSetsEngine(message.recipes);return}
 queued=message;
 if(scheduled)return;
 scheduled=true;
 setTimeout(()=>{
  scheduled=false;const job=queued;queued=undefined;if(!job)return;
  try{self.postMessage({id:job.id,graph:engine.build(job.request)})}
  catch(error){self.postMessage({id:job.id,error:error instanceof Error?error.message:String(error)})}
 },0);
};
