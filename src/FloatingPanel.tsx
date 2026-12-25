import {useEffect,useLayoutEffect,useState,type ReactNode,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {floatingPanelPosition} from './uiGeometry';

export function inPanel(root:RefObject<HTMLElement|null>,panel:RefObject<HTMLElement|null>,target:EventTarget|null){
 return target instanceof Node&&(root.current?.contains(target)||panel.current?.contains(target));
}
/** A viewport-anchored portal avoids clipping by the chart's scroll container. */
export function FloatingPanel({anchor,panel,id,labelledBy,children}:{anchor:RefObject<HTMLButtonElement|null>;panel:RefObject<HTMLDivElement|null>;id:string;labelledBy:string;children:ReactNode}){
 const [position,setPosition]=useState<ReturnType<typeof floatingPanelPosition>|null>(null);
 useLayoutEffect(()=>{
  const update=()=>{
   const element=anchor.current;if(!element)return;
   const rect=element.getBoundingClientRect();
   const height=Math.min(470,(panel.current?.scrollHeight??470)+2);
   setPosition(floatingPanelPosition(rect,{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight},{width:300,height}));
  };
  update();
  const observer=new ResizeObserver(update);if(panel.current)observer.observe(panel.current);
  window.addEventListener('resize',update);document.addEventListener('scroll',update,true);
  return()=>{observer.disconnect();window.removeEventListener('resize',update);document.removeEventListener('scroll',update,true)};
 },[anchor,panel]);
 // Focusing the panel keeps Tab navigation local even though its DOM is portalled.
 useEffect(()=>{panel.current?.focus({preventScroll:true})},[panel]);
 return createPortal(<div ref={panel} id={id} className="ps-axis-popover ps-floating-panel" role="dialog" aria-labelledby={labelledBy} tabIndex={-1} style={position?{position:'fixed',...position,visibility:'visible'}:{position:'fixed',visibility:'hidden'}}>{children}</div>,document.body);
}
