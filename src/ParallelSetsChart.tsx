import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {colors} from './model';
import {short} from './parallelSets';
import type {ParallelGraph} from './parallelSetsEngine';
import {categoryHitBounds,nextRibbonIndex,tooltipPosition} from './uiGeometry';

type Selection={key:string;ids:string[];label:string};
export const ParallelSetsChart=memo(function ParallelSetsChart({graph,onDrill}:{graph:ParallelGraph;onDrill:(ids:string[],label:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),tooltip=useRef<HTMLDivElement>(null);
 const pointer=useRef<{x:number;y:number}|null>(null),frame=useRef(0),keyboard=useRef(-1);
 const tooltipPoint=useRef({x:8,y:8}),tooltipSize=useRef({width:300,height:100});
 const [selection,setSelection]=useState<Selection|null>(null);
 const selectedKey=useRef<string|null>(null);
 const index=useMemo(()=>{
  const paths=graph.ribbons.map(r=>new Path2D(r.d));
  const memberships=new Map<string,number[]>();
  graph.ribbons.forEach((r,i)=>r.recipeIds.forEach(id=>{let list=memberships.get(id);if(!list){list=[];memberships.set(id,list)}list.push(i)}));
  return {paths,memberships};
 },[graph]);
 const layers=useRef<{background:HTMLCanvasElement;hit:CanvasRenderingContext2D;ratio:number}|null>(null);
 const selectedRibbons=useMemo(()=>{
  if(!selection)return null;
  const active=new Set<number>();for(const id of selection.ids)for(const i of index.memberships.get(id)??[])active.add(i);
  return active;
 },[selection,index]);
 const selectedIds=useMemo(()=>selection?new Set(selection.ids):null,[selection]);
 useLayoutEffect(()=>{
  const element=canvas.current;if(!element)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  element.width=Math.round(graph.width*ratio);element.height=Math.round(graph.height*ratio);
  const background=document.createElement('canvas');background.width=element.width;background.height=element.height;
  const context=background.getContext('2d')!;context.scale(ratio,ratio);
  const hitCanvas=document.createElement('canvas');hitCanvas.width=graph.width;hitCanvas.height=graph.height;
  const hit=hitCanvas.getContext('2d',{willReadFrequently:true})!;
  // Canvas holds thousands of ribbons without thousands of DOM nodes/listeners.
  graph.ribbons.forEach((r,i)=>{
   context.globalAlpha=.3;context.fillStyle=colors[r.base]??'#9fb491';context.fill(index.paths[i]);
   const code=i+1;hit.fillStyle=`rgb(${code&255},${(code>>8)&255},${(code>>16)&255})`;hit.fill(index.paths[i]);
  });
  layers.current={background,hit,ratio};
  const visible=element.getContext('2d')!;visible.drawImage(background,0,0);
  selectedKey.current=null;setSelection(null);keyboard.current=-1;
  return()=>{layers.current=null;cancelAnimationFrame(frame.current);frame.current=0;pointer.current=null};
 },[graph,index]);
 useLayoutEffect(()=>{
  const element=canvas.current,layer=layers.current;if(!element||!layer)return;
  const ctx=element.getContext('2d')!;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,element.width,element.height);
  ctx.globalAlpha=selectedRibbons ? 0.08 : 1;ctx.drawImage(layer.background,0,0);ctx.globalAlpha=1;
  if(selectedRibbons){ctx.scale(layer.ratio,layer.ratio);ctx.globalAlpha=.72;for(const i of selectedRibbons){ctx.fillStyle=colors[graph.ribbons[i].base]??'#9fb491';ctx.fill(index.paths[i])}ctx.globalAlpha=1}
 },[graph,index,selectedRibbons]);
 useEffect(()=>()=>cancelAnimationFrame(frame.current),[]);
 const position=(x:number,y:number)=>{
  tooltipPoint.current={x,y};
  if(tooltip.current){const p=tooltipPosition({x,y},tooltipSize.current,{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight});tooltip.current.style.left=`${p.left}px`;tooltip.current.style.top=`${p.top}px`}
 };
 useLayoutEffect(()=>{
  if(!selection||!tooltip.current)return;
  tooltipSize.current={width:tooltip.current.offsetWidth,height:tooltip.current.offsetHeight};
  position(tooltipPoint.current.x,tooltipPoint.current.y);
 },[selection]);
 const choose=(next:Selection|null,x?:number,y?:number)=>{
  if(selectedKey.current!==(next?.key??null)){selectedKey.current=next?.key??null;setSelection(next)}
  if(x!==undefined&&y!==undefined)position(x,y);
 };
 const ribbonAt=(clientX:number,clientY:number)=>{
  const rect=canvas.current!.getBoundingClientRect(),x=clientX-rect.left,y=clientY-rect.top;
  if(!layers.current||x<0||y<0||x>=graph.width||y>=graph.height)return -1;
  const pixel=layers.current.hit.getImageData(Math.floor(x),Math.floor(y),1,1).data;
  const i=pixel[0]+(pixel[1]<<8)+(pixel[2]<<16)-1;
  // Anti-aliased edge colours are never interpreted as a different recipe path.
  return i>=0&&i<index.paths.length&&layers.current.hit.isPointInPath(index.paths[i],x,y)?i:-1;
 };
 const selectRibbon=(i:number,x?:number,y?:number)=>{const r=graph.ribbons[i];choose(r?{key:r.key,ids:r.recipeIds,label:r.labels.join(' → ')}:null,x,y)};
 const move=(event:PointerEvent<HTMLCanvasElement>)=>{
  keyboard.current=-1;
  pointer.current={x:event.clientX,y:event.clientY};if(frame.current)return;
  frame.current=requestAnimationFrame(()=>{frame.current=0;const p=pointer.current;if(p)selectRibbon(ribbonAt(p.x,p.y),p.x,p.y)});
 };
 const clear=()=>{pointer.current=null;cancelAnimationFrame(frame.current);frame.current=0;keyboard.current=-1;choose(null)};
 return <>
  <div className="ps-plot" style={{width:graph.width,height:graph.height}}>
   <canvas ref={canvas} className="ps-ribbon-canvas" style={{width:graph.width,height:graph.height}} tabIndex={0} role="group" aria-label="帯の選択。左右矢印キーで帯を選び、Enterで絞り込み" onPointerMove={move} onPointerLeave={clear} onClick={e=>{const i=ribbonAt(e.clientX,e.clientY);if(i>=0){const r=graph.ribbons[i];clear();onDrill(r.recipeIds,r.labels.join(' → '))}}} onBlur={clear} onKeyDown={e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();keyboard.current=nextRibbonIndex(keyboard.current,e.key==='ArrowRight'?1:-1,graph.ribbons.length);const rect=canvas.current!.getBoundingClientRect();selectRibbon(keyboard.current,Math.max(0,rect.left)+20,Math.max(0,rect.top)+20)}
    if((e.key==='Enter'||e.key===' ')&&keyboard.current>=0){e.preventDefault();const r=graph.ribbons[keyboard.current];clear();onDrill(r.recipeIds,r.labels.join(' → '))}
   }}/>
   <svg className="ps-svg ps-label-overlay" width={graph.width} height={graph.height} role="group" aria-label="選択した中間軸によるパラレルセット">
    <g aria-hidden="true">{graph.axes.map(axis=><line key={axis.dimension} x1={axis.x+3.5} x2={axis.x+3.5} y1={15} y2={575} stroke="#354a34" strokeDasharray="2 5"/>)}</g>
    {graph.axes.flatMap(axis=>axis.categories.map(category=>{const label=`${axis.label}：${category.description}`,hit=categoryHitBounds(category);return <g key={category.key} className="ps-category" role="button" tabIndex={0} aria-label={`${axis.label}：${category.label}：${category.recipeIds.length}件`} opacity={!selectedIds||category.recipeIds.some(id=>selectedIds.has(id))?1:.2} onPointerMove={e=>choose({key:category.key,ids:category.recipeIds,label},e.clientX,e.clientY)} onPointerLeave={clear} onFocus={e=>{const rect=e.currentTarget.getBoundingClientRect();choose({key:category.key,ids:category.recipeIds,label},rect.left,rect.top)}} onBlur={clear} onClick={()=>{clear();onDrill(category.recipeIds,`${axis.label}：${category.label}`)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();clear();onDrill(category.recipeIds,`${axis.label}：${category.label}`)}}}>
     <rect x={axis.x} y={category.y0} width={7} height={Math.max(.8,category.y1-category.y0)} fill={axis.dimension==='base'?colors[category.label]??'#b6c9a6':'#b4c8a5'} rx={1}/><rect x={axis.x-3} y={hit.top} width={210} height={hit.bottom-hit.top} fill="transparent"/>
     <text x={axis.x+13} y={(category.y0+category.y1)/2-3} stroke="#101818" strokeWidth={4} paintOrder="stroke"><tspan>{short(category.label,16)}</tspan><tspan x={axis.x+13} dy="1.45em" className="node-count">{category.recipeIds.length.toLocaleString()} 件{category.grouped?' · 選択して展開':''}</tspan></text><title>{category.description}：{category.recipeIds.length}件</title>
    </g>}))}
   </svg>
  </div>
  <div ref={tooltip} className="tooltip ps-tooltip" role="tooltip" hidden={!selection} aria-live="polite" aria-label={selection?.label}><span className="ps-tooltip-label">{selection?.label}</span><strong>{selection?.ids.length.toLocaleString()}<small>カクテル</small></strong></div>
 </>;
});
