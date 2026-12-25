import {flushSync} from 'react-dom';

type Transition={ready:Promise<void>;finished:Promise<void>;skipTransition:()=>void};
let previous:Transition|undefined;
let clearFallback:(()=>void)|undefined;

function crossfadeCanvas(update:()=>void){
 const canvas=document.querySelector<HTMLElement>('.explorer-canvas');
 if(!canvas||typeof canvas.animate!=='function'){flushSync(update);return}
 const oldHeight=canvas.getBoundingClientRect().height;
 const scrollPositions=[...canvas.querySelectorAll<HTMLElement>('.chart-scroll,.nested-breadcrumb')].map(el=>({left:el.scrollLeft,top:el.scrollTop}));
 const outgoing=canvas.cloneNode(true) as HTMLElement;
 // cloneNode does not copy Canvas pixels. Preserve the outgoing graph in the
 // crossfade fallback just as the browser's native view transition does.
 const sourceCanvases=canvas.querySelectorAll('canvas');
 outgoing.querySelectorAll('canvas').forEach((copy,i)=>copy.getContext('2d')?.drawImage(sourceCanvases[i],0,0));
 outgoing.classList.add('canvas-outgoing');outgoing.setAttribute('aria-hidden','true');outgoing.inert=true;
 outgoing.querySelectorAll('.tooltip').forEach(el=>el.remove());
 Object.assign(outgoing.style,{position:'absolute',inset:'0 auto auto 0',width:'100%',height:`${oldHeight}px`,margin:'0',zIndex:'8',pointerEvents:'none',viewTransitionName:'none'});
 flushSync(update);
 const newHeight=canvas.getBoundingClientRect().height;
 canvas.append(outgoing);
 outgoing.querySelectorAll<HTMLElement>('.chart-scroll,.nested-breadcrumb').forEach((el,i)=>{const position=scrollPositions[i];if(position){el.scrollLeft=position.left;el.scrollTop=position.top}});
 const fade=outgoing.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-out'});
 const resize=Math.abs(newHeight-oldHeight)>1?canvas.animate([{height:`${oldHeight}px`},{height:`${newHeight}px`}],{duration:200,easing:'cubic-bezier(.2,.7,.2,1)'}):undefined;
 let removed=false;
 const cleanup=()=>{if(removed)return;removed=true;outgoing.remove();fade.cancel();resize?.cancel();if(clearFallback===cleanup)clearFallback=undefined};
 clearFallback=cleanup;
 void fade.finished.catch(()=>{}).then(cleanup);
 void resize?.finished.catch(()=>{});
}

/** Keep the old canvas visible until React has committed the complete next view. */
export function navigateCanvas(update:()=>void){
 const doc=document as Document&{startViewTransition?:(callback:()=>void)=>Transition};
 previous?.skipTransition();
 clearFallback?.();
 const canvas=document.querySelector<HTMLElement>('.explorer-canvas');
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  canvas?.setAttribute('data-navigation-mode','reduced-motion');
  flushSync(update);return;
 }
 if(!doc.startViewTransition){canvas?.setAttribute('data-navigation-mode','crossfade');crossfadeCanvas(update);return}
 canvas?.setAttribute('data-navigation-mode','native');
 const transition=doc.startViewTransition(()=>flushSync(update));
 previous=transition;
 void transition.ready.catch(()=>{});
 void transition.finished.catch(()=>{}).finally(()=>{if(previous===transition)previous=undefined});
}
