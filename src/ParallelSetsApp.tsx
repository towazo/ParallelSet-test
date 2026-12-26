import {useCallback,useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {formatAbv,loadDataset,type Dataset,type Recipe} from './data';
import {colors} from './model';
import {dimensionOptions,short,type EndDimension,type MiddleDimension} from './parallelSets';
import {ParallelSetsChart} from './ParallelSetsChart';
import {ParallelAxes} from './ParallelAxes';
import {AxisAddControl} from './AxisAddControl';
import {useParallelGraph} from './useParallelGraph';
import {navigateCanvas} from './navigation';
import {loadSequenceRecipe} from './sequence';
import {reorderAxes} from './axisOrder';

function ParallelExplorer({dataset}:{dataset:Dataset}){
 const [choices,setChoices]=useState<MiddleDimension[]>(['pattern']);
 const [endDimension,setEndDimension]=useState<EndDimension>('method');
 const [levels,setLevels]=useState([{label:'全体',recipes:dataset.recipes}]);const current=levels.at(-1)!;
 const [detail,setDetail]=useState<Recipe|null>(null);const [preparing,setPreparing]=useState(false);const request=useRef(0);
 const chartRef=useRef<HTMLDivElement>(null);const [availableWidth,setAvailableWidth]=useState(1160);
 useLayoutEffect(()=>{const element=chartRef.current;if(!element)return;const measure=()=>setAvailableWidth(element.clientWidth);measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect()},[]);
 useEffect(()=>()=>{request.current++},[]);
 const width=Math.max(760+choices.length*240,availableWidth);
 const {graph,busy,error:graphError,retry}=useParallelGraph(dataset.recipes,current.recipes,choices,width,endDimension);
 const back=(index:number)=>{request.current++;setPreparing(false);setLevels(ls=>ls.slice(0,index+1));setDetail(null)};
 const change=(index:number,value:MiddleDimension)=>setChoices(old=>old.includes(value)||value===endDimension?old:old.map((key,i)=>i===index?value:key));
 const changeEnd=(value:EndDimension)=>{if(!choices.some(choice=>choice===value))setEndDimension(value)};
 const insertAxis=(index:number,value:MiddleDimension)=>setChoices(old=>old.includes(value)||value===endDimension?old:[...old.slice(0,index),value,...old.slice(index)]);
 const removeAxis=(index:number)=>setChoices(old=>old.filter((_,i)=>i!==index));
 const reorderAxis=useCallback((from:number,to:number)=>setChoices(old=>reorderAxes(old,from,to)),[]);
 const moveAxis=(index:number,direction:number)=>reorderAxis(index,index+direction);
 const drill=useCallback((ids:string[],label:string)=>{
  const selected=new Set(ids),recipes=current.recipes.filter(r=>selected.has(r.id));
  if(recipes.length===current.recipes.length||!recipes.length)return;
  request.current++;setPreparing(false);setLevels(ls=>[...ls,{label,recipes}]);setDetail(null);
 },[current.recipes]);
 const openRecipe=async()=>{if(current.recipes.length!==1)return;const ticket=++request.current;setPreparing(true);const record=await loadSequenceRecipe(current.recipes[0]);if(ticket!==request.current)return;navigateCanvas(()=>{if(ticket!==request.current)return;setDetail(record);setPreparing(false)})};
 const goBack=()=>{if(detail){navigateCanvas(()=>setDetail(null))}else if(levels.length>1)back(levels.length-2)};
 useEffect(()=>{
  const escape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented)return;
   if(event.target instanceof Element&&event.target.closest('select'))return;
   if(detail||levels.length>1){event.preventDefault();goBack()}
  };
  document.addEventListener('keydown',escape);
  return()=>document.removeEventListener('keydown',escape);
 });
 return <div className="app overview-app ps-app">
  <header><a className="brand" href="./"><span className="brand-mark">◈</span>Cocktail Explorer<span className="brand-dot">.</span></a><span className="header-note">PARALLEL SETS / EXPLORE THE CONNECTIONS</span></header>
  <main><div className="intro"><div><div className="eyebrow">CHOOSE YOUR PERSPECTIVE</div><h1>軸を選んで、<span>カクテルのつながりを探る。</span></h1><p>ベース酒から、材料・技法のつながりへ。中間と最後の軸を変えて、同じレシピを比較します。</p></div><div className="overview-stats"><strong>{current.recipes.length.toLocaleString()}<small>表示中 / 全 {dataset.recipes.length.toLocaleString()} 件</small></strong><span>24cocktails API<br/>PARALLEL SETS</span></div></div>
  <div className="ps-inline-guide"><span>中間軸 <strong>{choices.length}</strong> / {dimensionOptions.length-(endDimension==='cocktail'?0:1)}</span><p>軸間の「＋ 追加」で項目を追加 · 中間軸をドラッグして並べ替え · 最後の軸名から項目を変更</p></div>
  <div className="overview-legend">{Object.entries(colors).map(([base,color])=><span key={base}><i style={{background:color}}/>{base}</span>)}<span className="legend-explanation">帯の太さ＝レシピ件数 · 色＝ベース酒</span></div>
  <div className="explorer-canvas ps-canvas"><div className="nested-title"><div><small>PARALLEL SETS / 同じ集団を複数の軸で比較</small><h2>{levels.length===1?'全体のつながり':`${current.recipes.length.toLocaleString()} 件にフォーカス`}</h2></div><div className="navigation-actions"><button className="back-button" disabled={levels.length===1&&!detail} onClick={goBack}>← ひとつ戻る <kbd>Esc</kbd></button><button disabled={levels.length===1&&!detail} onClick={()=>back(0)}>↖ 全体へ戻る</button></div></div>
   <nav className="nested-breadcrumb" aria-label="パラレルセットの階層">{levels.map((level,i)=><span key={i}>{i>0?' › ':''}<button aria-current={i===levels.length-1?'location':undefined} onClick={()=>back(i)} title={level.label}>{short(level.label,22)} <small>({level.recipes.length.toLocaleString()}件)</small></button></span>)}</nav>
   <div className="ps-instructions"><p>線をクリックして関連経路を強調。区間名をクリック、または選択後のボタンで絞り込めます。<br/>各軸は同じレシピを1回ずつ数えます。左右は比較の軸で、材料の投入順ではありません。</p><div className="ps-diagram-tools"><span role="status">{graphError||(busy?'グラフを更新中…':'')}</span>{graphError&&<button onClick={retry}>再試行</button>}<AxisAddControl choices={choices} endDimension={endDimension} disabled={busy||!!graphError} onInsert={insertAxis}/></div></div>
   <div className="chart-scroll ps-scroll" ref={chartRef} aria-busy={busy} style={{'--ps-viewport-width':`${availableWidth}px`} as CSSProperties}><div className="ps-chart-body" style={{width:graph?.width??width,minWidth:graph?.width??width}} inert={busy||!!graphError}>{graph?<ParallelSetsChart graph={graph} onDrill={drill}><ParallelAxes axes={graph.axes} width={graph.width} onInsert={insertAxis} onChange={change} onEndChange={changeEnd} onRemove={removeAxis} onMove={moveAxis} onReorder={reorderAxis}/></ParallelSetsChart>:<div className="ps-graph-placeholder">グラフを作成しています…</div>}</div></div>
   <div className="ps-chart-note">同じカテゴリでも、帯はそれまでに通った軸の組み合わせごとに分かれます。途中の軸で経路が入れ替わることはありません。多い値は名前の範囲などに集約し、選択すると内側を展開します。</div>
   {current.recipes.length===1&&<div className="ps-recipe-detail"><div><strong>{current.recipes[0].name}</strong><span>{current.recipes[0].base} · 度数 {formatAbv(current.recipes[0].abv)} · {current.recipes[0].method}</span></div><button disabled={preparing} onClick={()=>void openRecipe()}>{preparing?'出典を確認中…':'材料・調製手順を確認'}</button>{detail&&<div className="ps-source-content"><h3>材料・分量（出典の掲載順）</h3><ol>{detail.ingredients.map((item,i)=><li key={i}>{item}</li>)}</ol><h3>出典の調製手順</h3><ol>{detail.steps?.map((step,i)=><li key={i}>{step}</li>)}</ol><a href={detail.url} target="_blank" rel="noreferrer">24cocktails の元レシピ ↗</a><small>{detail.stepSource==='api'?'個別APIで確認済み':'取得済みの英語原文'}。材料一覧の並びから投入順は推定していません。</small></div>}</div>}
  </div><div className="overview-footnote"><span>全 {dataset.recipes.length.toLocaleString()} 件を保持 · 取得 {new Date(dataset.fetchedAt).toLocaleDateString('ja-JP')} · 材料の分類・ベース材料の推定は行いません。</span><a href="https://24cocktails.com/developers.html" target="_blank" rel="noreferrer">24cocktails API ↗</a></div></main>
 </div>;
}
export function ParallelSetsApp(){const [dataset,setDataset]=useState<Dataset|null>(null),[error,setError]=useState('');useEffect(()=>{let active=true;loadDataset().then(data=>{if(active)setDataset(data)}).catch(e=>{if(active)setError(String(e))});return()=>{active=false}},[]);return dataset?<ParallelExplorer dataset={dataset}/>:<main role="status"><h1>Cocktail Explorer</h1><p>{error||'APIデータからパラレルセットを作成しています…'}</p>{error&&<button onClick={()=>location.reload()}>再読み込み</button>}</main>}

