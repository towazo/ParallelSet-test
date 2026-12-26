import {useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react';
import {formatAbv,type Recipe} from './data';
import {recipeListRange} from './uiGeometry';

export function RecipeList({recipes,active,onSelect}:{recipes:Recipe[];active:boolean;onSelect:(recipe:Recipe)=>void}){
 const rows=recipes;
 const viewport=useRef<HTMLDivElement>(null),savedTop=useRef(0),lastIndex=useRef(-1),pendingFocus=useRef<number|null>(null);
 const [top,setTop]=useState(0),[height,setHeight]=useState(400),[focusRevision,setFocusRevision]=useState(0);
 const virtual=rows.length>100,{start,end}=virtual?recipeListRange(rows.length,top,height):{start:0,end:rows.length};
 useLayoutEffect(()=>{savedTop.current=0;lastIndex.current=-1;pendingFocus.current=null;setTop(0)},[recipes]);
 useLayoutEffect(()=>{
  const element=viewport.current!;
  const measure=()=>{if(element.clientHeight)setHeight(element.clientHeight)};
  measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();
 },[]);
 useLayoutEffect(()=>{
  if(!active)return;
  const element=viewport.current!;element.scrollTop=savedTop.current;
  if(lastIndex.current>=0)element.querySelector<HTMLButtonElement>(`[data-recipe-index="${lastIndex.current}"]`)?.focus({preventScroll:true});
 },[active]);
 useLayoutEffect(()=>{
  if(pendingFocus.current===null)return;
  const button=viewport.current?.querySelector<HTMLButtonElement>(`[data-recipe-index="${pendingFocus.current}"]`);
  if(button){button.focus({preventScroll:true});pendingFocus.current=null}
 },[top,focusRevision]);
 const keyDown=(event:KeyboardEvent<HTMLButtonElement>,index:number)=>{
  const next=event.key==='ArrowDown'?Math.min(rows.length-1,index+1):event.key==='ArrowUp'?Math.max(0,index-1):event.key==='Home'?0:event.key==='End'?rows.length-1:null;
  if(next===null)return;event.preventDefault();
  const element=viewport.current!,y=next*88;
  if(y<element.scrollTop)element.scrollTop=y;else if(y+88>element.scrollTop+element.clientHeight)element.scrollTop=y+88-element.clientHeight;
  savedTop.current=element.scrollTop;pendingFocus.current=next;setTop(element.scrollTop);setFocusRevision(value=>value+1);
 };
 return <div ref={viewport} className="ps-recipe-list-viewport" style={{height:Math.min(400,rows.length*88)}} onScroll={event=>{if(active){savedTop.current=event.currentTarget.scrollTop;setTop(savedTop.current)}}}>
  <ul className="ps-recipe-list" aria-label="該当するカクテル一覧" style={{height:rows.length*88}}>
   {rows.slice(start,end).map((recipe,offset)=>{const index=start+offset;return <li key={recipe.id} aria-posinset={index+1} aria-setsize={rows.length} style={{top:index*88,height:88}}><button type="button" data-recipe-index={index} aria-label={`${recipe.name}の詳細を見る`} onKeyDown={event=>keyDown(event,index)} onClick={()=>{lastIndex.current=index;onSelect(recipe)}}><span><strong title={recipe.name}>{recipe.name}</strong><small>{recipe.base} · {formatAbv(recipe.abv)} · {recipe.method||'技法未記載'}</small></span><span aria-hidden="true">→</span></button></li>})}
  </ul>
 </div>;
}
