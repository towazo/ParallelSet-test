import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent,type RefObject} from 'react';
import type {SetAxis} from './parallelSets';
import {axisDropIndex,dragScrollDelta} from './axisOrder';

type Drag={source:number;target:number;pointerId:number;startX:number;clientX:number;startScroll:number;positions:number[];active:boolean;capture:HTMLElement;scroll:HTMLElement|null};
type Preview={source:number;target:number;offset:number};
export function useAxisDrag(axes:SetAxis[],root:RefObject<HTMLDivElement|null>,onReorder:(from:number,to:number)=>void,onStart:()=>void){
 const session=useRef<Drag|null>(null),frame=useRef(0),suppressUntil=useRef(0);
 const commit=useRef(onReorder),start=useRef(onStart);
 const [preview,setPreview]=useState<Preview|null>(null);
 useLayoutEffect(()=>{commit.current=onReorder;start.current=onStart},[onReorder,onStart]);
 const result=(drag:Drag)=>{
  const offset=Math.max(drag.positions[0]-drag.positions[drag.source],Math.min(drag.clientX-drag.startX+(drag.scroll?.scrollLeft??0)-drag.startScroll,drag.positions.at(-1)!-drag.positions[drag.source]));
  return {source:drag.source,target:axisDropIndex(drag.positions,drag.positions[drag.source]+offset),offset};
 };
 const finish=(apply:boolean)=>{
  const drag=session.current;if(!drag)return;
  session.current=null;cancelAnimationFrame(frame.current);frame.current=0;
  if(drag.capture.hasPointerCapture(drag.pointerId))drag.capture.releasePointerCapture(drag.pointerId);
  setPreview(null);
  if(drag.active){
   suppressUntil.current=performance.now()+250;
   const next=result(drag);if(apply&&next.source!==next.target)commit.current(next.source,next.target);
  }
 };
 useEffect(()=>{
  const cancel=()=>finish(false);window.addEventListener('blur',cancel);
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&session.current){event.preventDefault();event.stopPropagation();finish(false)}};
  window.addEventListener('keydown',escape,true);
  return()=>{window.removeEventListener('blur',cancel);window.removeEventListener('keydown',escape,true);const drag=session.current;session.current=null;cancelAnimationFrame(frame.current);frame.current=0;if(drag?.capture.hasPointerCapture(drag.pointerId))drag.capture.releasePointerCapture(drag.pointerId)};
 },[]);
 useEffect(()=>{finish(false)},[axes]);
 const tick=()=>{
  const drag=session.current;if(!drag?.active){frame.current=0;return}
  if(drag.scroll){const rect=drag.scroll.getBoundingClientRect();drag.scroll.scrollLeft+=dragScrollDelta(drag.clientX,rect.left,rect.right)}
  const next=result(drag);drag.target=next.target;
  setPreview(previous=>previous&&previous.source===next.source&&previous.target===next.target&&previous.offset===next.offset?previous:next);
  frame.current=requestAnimationFrame(tick);
 };
 const move=(event:PointerEvent<HTMLDivElement>)=>{
  const drag=session.current;if(!drag||event.pointerId!==drag.pointerId)return;
  drag.clientX=event.clientX;
  if(!drag.active&&Math.abs(drag.clientX-drag.startX)<7)return;
  event.preventDefault();
  if(!drag.active){drag.active=true;start.current();frame.current=requestAnimationFrame(tick)}
 };
 return {preview,bind:(index:number)=>({
  onPointerDown:(event:PointerEvent<HTMLDivElement>)=>{
   if(event.button!==0||!event.isPrimary||axes.length<4)return;
   const capture=(event.target as HTMLElement).closest<HTMLElement>('button')??event.currentTarget;
   const scroll=root.current?.closest<HTMLElement>('.ps-scroll')??null;
   session.current={source:index,target:index,pointerId:event.pointerId,startX:event.clientX,clientX:event.clientX,startScroll:scroll?.scrollLeft??0,positions:axes.slice(1,-1).map(axis=>axis.x),active:false,capture,scroll};
   capture.setPointerCapture(event.pointerId);
  },
  onPointerMove:move,
  onPointerUp:(event:PointerEvent<HTMLDivElement>)=>{if(session.current?.pointerId===event.pointerId){session.current.clientX=event.clientX;finish(true)}},
  onPointerCancel:()=>finish(false),
  onLostPointerCapture:()=>finish(false),
  onClickCapture:(event:React.MouseEvent<HTMLDivElement>)=>{if(performance.now()<suppressUntil.current){event.preventDefault();event.stopPropagation()}},
  onKeyDown:(event:React.KeyboardEvent<HTMLDivElement>)=>{if(event.key==='Escape'&&session.current){event.preventDefault();event.stopPropagation();finish(false)}},
 })};
}
