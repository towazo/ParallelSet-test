import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {dimensionOptions,endDimensionOptions,type EndDimension,type MiddleDimension,type SetAxis} from './parallelSets';
import {AxisAddControl} from './AxisAddControl';
import {FloatingPanel,inPanel} from './FloatingPanel';
import {useAxisDrag} from './useAxisDrag';
import {MaterialAxisEditor} from './MaterialAxisEditor';
import type {MaterialAxisSettings,MaterialOption} from './materialAxes';

type Props={
 axes:SetAxis[];width:number;
 onInsert:(index:number,value:MiddleDimension)=>void;
 onChange:(index:number,value:MiddleDimension)=>void;
 onEndChange:(value:EndDimension)=>void;
 onRemove:(index:number)=>void;
 onMove:(index:number,direction:number)=>void;
 onReorder:(from:number,to:number)=>void;
 materials:MaterialAxisSettings;materialOptions:MaterialOption[];onMaterialsChange:(settings:MaterialAxisSettings)=>void;
};
type Editor={index:number};

/** Controls live beside the axes, independently of the expensive ribbon layer. */
export function ParallelAxes({axes,width,onInsert,onChange,onEndChange,onRemove,onMove,onReorder,materials,materialOptions,onMaterialsChange}:Props){
 const [editor,setEditor]=useState<Editor|null>(null);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement|null>(null),panel=useRef<HTMLDivElement>(null);
 const titleId=useId();
 const middle=useMemo(()=>axes.slice(1,-1).map(axis=>axis.dimension as MiddleDimension),[axes]);
 const endDimension=axes.at(-1)!.dimension as EndDimension;
 const close=(restore=false)=>{setEditor(null);if(restore)trigger.current?.focus({preventScroll:true})};
 const {preview,bind}=useAxisDrag(axes,root,onReorder,()=>close());
 useEffect(()=>{
  if(!editor)return;
  const outside=(event:PointerEvent)=>{if(!inPanel(root,panel,event.target))setEditor(null)};
  document.addEventListener('pointerdown',outside);
  return()=>document.removeEventListener('pointerdown',outside);
 },[editor]);
 // Recomputed axes invalidate the old slot positions and close any open editor.
 useEffect(()=>{setEditor(null)},[axes]);
 const toggle=(index:number,button:HTMLButtonElement)=>{
  trigger.current=button;
  setEditor(current=>current?.index===index?null:{index});
 };
 const options=(index:number)=>{
  const last=index===middle.length;
  return (last?endDimensionOptions:dimensionOptions).map(option=>{
  const selected=(last?endDimension:middle[index])===option.key;
  const used=axes.slice(1).some(axis=>axis.dimension===option.key)&&!selected;
  return <button key={option.key} type="button" className="ps-axis-option" disabled={used} aria-pressed={selected} onClick={()=>{
   close(true);
   if(last)onEndChange(option.key);else onChange(index,option.key as MiddleDimension);
  }}><span>{option.label}<small>{selected?'表示中':used?'他の軸で使用中':''}</small></span><small>{option.note}</small></button>;
 })};
 return <div ref={root} className={`ps-axis-headings ps-inline-axes${preview?' ps-axes-dragging':''}`} style={{width}} onKeyDown={event=>{
  if(event.key==='Escape'&&editor){event.preventDefault();event.stopPropagation();close(true)}
 }} onBlur={event=>{if(event.relatedTarget&&!inPanel(root,panel,event.relatedTarget))close()}}>
  {axes.map((axis,i)=>{
   const fixed=i===0,last=i===axes.length-1,index=i-1,movable=!fixed&&!last;
   const open=editor?.index===index;
   const dragging=movable&&preview?.source===index,target=movable&&preview?.target===index&&preview.source!==index;
   return <div className={`ps-axis-heading${dragging?' ps-axis-being-dragged':''}${target?' ps-axis-drop-target':''}`} key={axis.dimension} style={{left:axis.x,transform:dragging?`translateX(${preview.offset}px)`:undefined}}>
    <small>{String(i+1).padStart(2,'0')} {fixed?'FIXED':last?'SELECTED / LAST':'SELECTED'}</small>
    {fixed?<div className="ps-fixed-heading"><strong>{axis.label}</strong><span>{axis.categories.length} 区間</span></div>:<div className={last?'ps-axis-end-row':'ps-axis-drag-row'} {...(movable?bind(index):{})}>
     {movable&&<button type="button" className="ps-axis-grip" aria-label={`${axis.label}をドラッグして並べ替え`} aria-describedby={titleId+'-drag-help'} title="左右へドラッグして移動（左右キーでも操作できます）" disabled={middle.length<2} onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();onMove(index,event.key==='ArrowLeft'?-1:1)}}}><svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">{[3,8,13].flatMap(y=>[2,7].map(x=><circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="currentColor"/>))}</svg></button>}
     <button type="button" className="ps-axis-edit" aria-label={`${last?'最後の軸':`中間軸 ${i}`}：${axis.label}を編集`} aria-expanded={open} aria-haspopup="dialog" aria-controls={open?titleId+'-panel':undefined} title={last?'クリックして最後の軸を変更':'クリックで編集・左右にドラッグで移動'} onClick={event=>toggle(index,event.currentTarget)}><strong>{axis.label}</strong><span>{axis.categories.length} 区間</span><span className="ps-edit-chevron" aria-hidden="true">⌄</span></button>
    </div>}
    {axis.detail&&<span className="ps-material-summary" title={axis.detail}>{axis.detail}</span>}
    {open&&<FloatingPanel anchor={trigger} panel={panel} id={titleId+'-panel'} labelledBy={titleId}>
     <div className="ps-popover-title"><strong id={titleId}>{last?'最後の軸':`中間軸 ${i}`} をカスタマイズ</strong><button type="button" aria-label="軸の編集を閉じる" onClick={()=>close(true)}>×</button></div>
     {(axis.dimension==='ingredientPair'||axis.dimension==='ingredientPresence')&&<MaterialAxisEditor pair={axis.dimension==='ingredientPair'} catalog={materialOptions} settings={materials} onApply={settings=>{close(true);onMaterialsChange(settings)}}/>}
     <section className="ps-axis-type-section" aria-labelledby={titleId+'-type'}>
      <h3 id={titleId+'-type'}>軸の種類を変更</h3>
      <div className="ps-axis-options">{options(index)}</div>
     </section>
     {!last&&<><div className="ps-inline-axis-actions"><button type="button" disabled={index===0} onClick={()=>{close(true);onMove(index,-1)}}>← 左へ移動</button><button type="button" disabled={index===middle.length-1} onClick={()=>{close(true);onMove(index,1)}}>右へ移動 →</button></div>
     <button type="button" className="ps-remove-axis" onClick={()=>{close(true);onRemove(index)}}>この軸を削除</button></>}
    </FloatingPanel>}
   </div>;
  })}
  {axes.slice(0,-1).map((axis,index)=>{
   const next=axes[index+1];
   return <div className="ps-axis-space" key={`${axis.dimension}-${next.dimension}`} style={{left:axis.x+202,width:Math.max(0,next.x-axis.x-218)}}><AxisAddControl choices={middle} endDimension={endDimension} disabled={!!preview} onInsert={onInsert} gap={{index,before:axis.label,after:next.label}} onOpen={()=>close()}/></div>;
  })}
  <p className="ps-sr-only" id={titleId+'-drag-help'}>中間軸の見出しを左右にドラッグして並べ替えます。移動用ボタンでは左右キーでも操作できます。両端の位置は固定で、最後の軸は名前をクリックして項目を変更できます。</p>
  <span className="ps-sr-only" role="status">{preview?`${axes[preview.source+1].label}を${preview.target+1}番目の中間軸へ移動`:''}</span>
 </div>;
}
