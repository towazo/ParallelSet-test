import {useId,useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {formatAbv,type Recipe} from './data';
import {RecipeList} from './RecipeList';

export function RecipeDialog({open,recipes,recipe,preparing,onSelect,onBack,onClose}:{open:boolean;recipes:Recipe[];recipe:Recipe|null;preparing:boolean;onSelect:(recipe:Recipe)=>void;onBack:()=>void;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),body=useRef<HTMLDivElement>(null),back=useRef<HTMLButtonElement>(null),outside=useRef(false),title=useId();
 useLayoutEffect(()=>{
  if(!open)return;
  const element=dialog.current!,previous=document.activeElement;
  const overflow=document.body.style.overflow,padding=document.body.style.paddingRight;
  // A stable gutter already keeps the scrollbar space. Padding it again would
  // resize the chart and trigger a graph rebuild and view transition on open.
  const stableGutter=getComputedStyle(document.documentElement).scrollbarGutter?.includes('stable');
  const scrollbar=stableGutter?0:window.innerWidth-document.documentElement.clientWidth;
  if(scrollbar)document.body.style.paddingRight=`${parseFloat(getComputedStyle(document.body).paddingRight)+scrollbar}px`;
  document.body.style.overflow='hidden';
  const before=performance.now();
  element.showModal();
  const shown=performance.now();
  let frame=0,frame2=0;
  if(import.meta.env.DEV)frame=requestAnimationFrame(()=>{frame2=requestAnimationFrame(()=>{const requested=performance.getEntriesByName('popup:request').at(-1)?.startTime??before;console.debug('popup:timing',JSON.stringify({recipes:recipes.length,beforeShow:before-requested,showModal:shown-before,nextFrame:performance.now()-requested}))})});
  return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(frame2);element.close();document.body.style.overflow=overflow;document.body.style.paddingRight=padding;if(previous instanceof HTMLElement||previous instanceof SVGElement)previous.focus({preventScroll:true})};
 },[open]);
 useLayoutEffect(()=>{if(!open)return;if(body.current)body.current.scrollTop=0;if(recipe&&recipes.length>1)back.current?.focus({preventScroll:true})},[open,recipe?.id]);
 const isOutside=(x:number,y:number)=>{const r=dialog.current!.getBoundingClientRect();return x<r.left||x>r.right||y<r.top||y>r.bottom};
 return createPortal(<dialog ref={dialog} className="ps-recipe-dialog" aria-labelledby={title} onCancel={event=>{event.preventDefault();onClose()}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose()}}} onPointerDown={event=>{outside.current=event.target===event.currentTarget&&isOutside(event.clientX,event.clientY)}} onPointerUp={event=>{if(outside.current&&event.target===event.currentTarget&&isOutside(event.clientX,event.clientY))onClose();outside.current=false}}>
  <div className="ps-recipe-dialog-header"><div>{recipe&&recipes.length>1&&<button ref={back} type="button" className="ps-recipe-list-back" onClick={onBack}>← 一覧へ戻る（{recipes.length.toLocaleString()}件）</button>}<p>{recipe?'COCKTAIL DETAILS':`${recipes.length.toLocaleString()} COCKTAILS`}</p><h2 id={title}>{recipe?.name??'該当するカクテル'}</h2></div><button type="button" aria-label="カクテル情報を閉じる" onClick={onClose}>×</button></div>
  <div ref={body} className="ps-recipe-dialog-body">
   <div hidden={!!recipe}><p className="ps-recipe-list-note">現在の軸では同じ値になる{recipes.length.toLocaleString()}件です。カクテルを選ぶと詳細を表示します。</p><RecipeList recipes={recipes} active={open&&!recipe} onSelect={onSelect}/><p className="ps-recipe-list-help">名前順に表示しています。↑↓キーでも移動できます。</p></div>
   {recipe&&<>
   <dl className="ps-recipe-facts">{[['ベース酒',recipe.base],['アルコール度数',formatAbv(recipe.abv)],['調製技法',recipe.method],['グラス',recipe.glass],['飾り付け',recipe.garnish]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'未記載'}</dd></div>)}</dl>
   <section><h3>材料・分量</h3><ul className="ps-recipe-ingredients">{recipe.ingredients.map((item,i)=><li key={i}>{item}{recipe.items?.[i]?.optional&&<small>任意</small>}</li>)}</ul></section>
   <section><h3>調製手順</h3>{recipe.steps?.length?<ol className="ps-recipe-steps">{recipe.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>:<p className="ps-recipe-empty">出典に調製手順の記載がありません。</p>}</section>
   <div className="ps-recipe-source"><p role="status">{preparing?'最新の出典を確認中…保存済みの情報を表示しています。':recipe.stepSource==='api'?'個別APIで確認済みの材料・調製手順です。':'保存済みの英語原文の調製手順を表示しています。'}</p><p>材料一覧は出典の掲載順です。投入順は調製手順をご確認ください。</p>{recipe.url&&<a href={recipe.url} target="_blank" rel="noreferrer">24cocktails の元レシピ ↗</a>}</div>
   </>}
  </div>
 </dialog>,document.body);
}
