import {useMemo,useState} from 'react';
import type {MaterialAxisSettings,MaterialOption} from './materialAxes';

type Props={pair:boolean;catalog:MaterialOption[];settings:MaterialAxisSettings;onApply:(settings:MaterialAxisSettings)=>void};
export function MaterialAxisEditor({pair,catalog,settings,onApply}:Props){
 const [draft,setDraft]=useState(settings),[query,setQuery]=useState('');
 const names=useMemo(()=>{const counts=new Map<string,number>();for(const item of catalog)counts.set(item.name,(counts.get(item.name)??0)+1);return counts},[catalog]);
 const normalize=(value:string)=>value.normalize('NFKC').toLowerCase().trim();
 const selected=pair?draft.pair:[draft.single];
 const visible=catalog.filter(item=>selected.some(m=>m.key===item.key)||normalize(item.name+' '+item.key).includes(normalize(query)));
 const changed=pair?draft.pair.some((m,i)=>m.key!==settings.pair[i].key):draft.single.key!==settings.single.key;
 const valid=selected.every(m=>catalog.some(item=>item.key===m.key))&&(!pair||draft.pair[0].key!==draft.pair[1].key);
 const select=(slot:number,key:string)=>{
  const item=catalog.find(m=>m.key===key);if(!item)return;
  const ref={key:item.key,name:item.name};
  setDraft(old=>pair?{...old,pair:slot===0?[ref,old.pair[1]]:[old.pair[0],ref]}:{...old,single:ref});
 };
 return <section className="ps-material-editor" aria-label="比較する材料の設定">
  <strong>比較する材料</strong>
  <input type="search" aria-label="材料の候補を検索" placeholder="材料名で候補を絞る" value={query} onChange={event=>setQuery(event.target.value)}/>
  {selected.map((material,i)=><label key={i}><span>{pair?`材料 ${i===0?'A':'B'}`:'対象の材料'}</span><select aria-label={pair?`材料${i===0?'A':'B'}`:'対象の材料'} value={material.key} onChange={event=>select(i,event.target.value)}>
   {visible.map(item=><option key={item.key} value={item.key} disabled={pair&&draft.pair[1-i].key===item.key}>{item.name} · {item.count.toLocaleString()}件{(names.get(item.name)??0)>1?` [${item.key}]`:''}</option>)}
  </select></label>)}
  <small>候補の件数は全データでの掲載数です。銘柄・種類の異なる材料は別に扱います。</small>
  <button type="button" className="ps-material-apply" disabled={!changed||!valid} onClick={()=>onApply(draft)}>材料を適用</button>
  <p>材料一覧に記載された有無で比較します。任意材料も含めます。{pair?'「Aのみ」はBが含まれない意味で、他の材料を除外しません。':''}</p>
 </section>;
}
