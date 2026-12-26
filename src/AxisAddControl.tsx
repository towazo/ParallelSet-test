import {useEffect,useId,useRef,useState} from 'react';
import {dimensionLabel,dimensionOptions,type EndDimension,type MiddleDimension} from './parallelSets';
import {FloatingPanel,inPanel} from './FloatingPanel';

type Props={choices:MiddleDimension[];endDimension:EndDimension;disabled:boolean;onInsert:(index:number,value:MiddleDimension)=>void;gap?:{index:number;before:string;after:string};onOpen?:()=>void};
/** The toolbar and quiet gap targets share one insertion menu implementation. */
export function AxisAddControl({choices,endDimension,disabled,onInsert,gap,onOpen}:Props){
 const [open,setOpen]=useState(false),[position,setPosition]=useState(choices.length);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 const id=useId(),available=dimensionOptions.filter(option=>!choices.includes(option.key)&&option.key!==endDimension);
 const close=(restore=false)=>{setOpen(false);if(restore)trigger.current?.focus({preventScroll:true})};
 useEffect(()=>{setOpen(false)},[choices,endDimension,disabled]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!inPanel(root,panel,event.target))setOpen(false)};
  document.addEventListener('pointerdown',outside);
  return()=>document.removeEventListener('pointerdown',outside);
 },[open]);
 const label=gap?`${gap.before}と${gap.after}の間に軸を追加`:'軸を追加';
 return <div ref={root} className={`ps-add-control${gap?' ps-gap-add-control':''}${open?' is-open':''}`} onKeyDown={event=>{
  if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close(true)}
 }} onBlur={event=>{if(event.relatedTarget&&!inPanel(root,panel,event.relatedTarget))close()}}>
  <button ref={trigger} type="button" className={gap?'ps-gap-add-button':'ps-add-axis-button'} disabled={disabled||!available.length} aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id+'-panel':undefined} title={available.length?(gap?label:'中間軸を追加'):'追加できる項目はすべて表示中です'} onClick={()=>{setPosition(gap?.index??choices.length);if(!open)onOpen?.();setOpen(value=>!value)}}>{gap?<span className="ps-gap-add-label"><span aria-hidden="true">＋</span><span>追加</span></span>:<><span aria-hidden="true">＋</span>軸を追加</>}</button>
  {open&&<FloatingPanel anchor={trigger} panel={panel} id={id+'-panel'} labelledBy={id+'-title'}>
   <div className="ps-popover-title"><strong id={id+'-title'}>軸を追加</strong><button type="button" aria-label="軸の追加を閉じる" onClick={()=>close(true)}>×</button></div>
   {gap?<p className="ps-gap-location">{gap.before} <span>→</span> 新しい軸 <span>→</span> {gap.after}</p>:<label className="ps-insertion-position"><span>追加する位置</span><select value={position} aria-label="追加する位置" onChange={event=>setPosition(Number(event.target.value))}>{['ベース酒',...choices.map(dimensionLabel)].map((label,index)=><option key={index} value={index}>{index===choices.length?`${dimensionLabel(endDimension)}の前`:`${label}の後`}</option>)}</select></label>}
   <div className="ps-axis-options">{available.map(option=><button key={option.key} type="button" className="ps-axis-option" onClick={()=>{close(true);onInsert(position,option.key)}}><span>{option.label}</span><small>{option.note}</small></button>)}</div>
  </FloatingPanel>}
 </div>;
}
