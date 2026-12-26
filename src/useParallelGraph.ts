import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {Recipe} from './data';
import type {EndDimension,MiddleDimension} from './parallelSets';
import type {ParallelGraph} from './parallelSetsEngine';
import {navigateCanvas} from './navigation';
import type {MaterialAxisSettings} from './materialAxes';

export function useParallelGraph(all:Recipe[],rows:Recipe[],middle:MiddleDimension[],width:number,endDimension:EndDimension,materials:MaterialAxisSettings){
 const config=useMemo(()=>({ids:rows.map(r=>r.id),middle,endDimension,materials,width,height:590}),[rows,middle,endDimension,materials,width]);
 const [generation,setGeneration]=useState(0);
 const latest=useRef(config);useLayoutEffect(()=>{latest.current=config},[config]);
 const worker=useRef<Worker|null>(null),revision=useRef(0),pending=useRef<{id:number;config:typeof config}|null>(null);
 const [result,setResult]=useState<{config:typeof config;graph:ParallelGraph;generation:number}|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  let instance:Worker;
  try{instance=new Worker(new URL('./parallelSets.worker.ts',import.meta.url),{type:'module'})}
  catch{setError('グラフの計算を開始できませんでした。再試行してください。');return}
  worker.current=instance;
  instance.onmessage=(event:MessageEvent<{id:number;graph:ParallelGraph;error?:string}>)=>{
   const request=pending.current;if(worker.current!==instance||!request||event.data.id!==request.id||request.config!==latest.current)return;
   if(event.data.error){setError(event.data.error);return}
   navigateCanvas(()=>{if(worker.current===instance&&pending.current?.id===request.id&&request.config===latest.current)setResult({config:request.config,graph:event.data.graph,generation})});
  };
  instance.onerror=()=>{if(worker.current===instance)setError('グラフの計算に失敗しました。再試行してください。')};
  try{instance.postMessage({type:'init',recipes:all})}catch{setError('レシピを計算処理に渡せませんでした。再試行してください。')}
  return()=>{instance.terminate();worker.current=null;pending.current=null};
 },[all,generation]);
 useEffect(()=>{
  const id=++revision.current;pending.current={id,config};
  // Coalesce resize/rapid selector updates; stale worker replies are ignored.
  const frame=requestAnimationFrame(()=>{try{worker.current?.postMessage({type:'build',id,request:config})}catch{setError('グラフの計算を依頼できませんでした。再試行してください。')}});
  return()=>cancelAnimationFrame(frame);
 },[all,config,generation]);
 const retry=useCallback(()=>{setError('');setGeneration(value=>value+1)},[]);
 return {graph:result?.graph??null,busy:!error&&(result?.config!==config||result.generation!==generation),error,retry};
}
