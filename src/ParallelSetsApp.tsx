import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {formatAbv,loadDataset,type Dataset,type Recipe} from './data';
import {colors} from './model';
import {dimensionOptions,short,type EndDimension,type MiddleDimension} from './parallelSets';
import {ParallelSetsChart} from './ParallelSetsChart';
import {ParallelAxes} from './ParallelAxes';
import {AxisAddControl} from './AxisAddControl';
import {useParallelGraph} from './useParallelGraph';
import {loadSequenceRecipe} from './sequence';
import {reorderAxes} from './axisOrder';
import {initialMaterialSettings,materialCatalog} from './materialAxes';
import {RecipeDialog} from './RecipeDialog';
import {isUniformCohort,prepareRecipeList} from './recipeCohort';

function ParallelExplorer({dataset}:{dataset:Dataset}){
 const [choices,setChoices]=useState<MiddleDimension[]>(['ingredientPair']);
 const materialOptions=useMemo(()=>materialCatalog(dataset.recipes),[dataset.recipes]);
 const [materials,setMaterials]=useState(()=>initialMaterialSettings(materialOptions));
 const [endDimension,setEndDimension]=useState<EndDimension>('method');
 const [levels,setLevels]=useState([{label:'全体',recipes:dataset.recipes}]);const current=levels.at(-1)!;
 const [detail,setDetail]=useState<Recipe|null>(null);const [preparing,setPreparing]=useState(false);const request=useRef(0);
 const [dialogOpen,setDialogOpen]=useState(false);
 const chartRef=useRef<HTMLDivElement>(null);const [availableWidth,setAvailableWidth]=useState(1160);
 useLayoutEffect(()=>{const element=chartRef.current;if(!element)return;const measure=()=>setAvailableWidth(element.clientWidth);measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect()},[]);
 useEffect(()=>()=>{request.current++},[]);
 const width=Math.max(760+choices.length*240,availableWidth);
 const {graph,busy,error:graphError,retry}=useParallelGraph(dataset.recipes,current.recipes,choices,width,endDimension,materials);
 const uniform=useMemo(()=>!!graph&&isUniformCohort(graph),[graph]);
 const canInspect=uniform&&!busy&&!graphError;
 const dialogRecipes=useMemo(()=>uniform?prepareRecipeList(current.recipes):[],[uniform,current.recipes]);
 const back=(index:number)=>{request.current++;setPreparing(false);setLevels(ls=>ls.slice(0,index+1));setDetail(null);setDialogOpen(false)};
 const change=useCallback((index:number,value:MiddleDimension)=>setChoices(old=>old.includes(value)||value===endDimension?old:old.map((key,i)=>i===index?value:key)),[endDimension]);
 const changeEnd=useCallback((value:EndDimension)=>{if(!choices.some(choice=>choice===value))setEndDimension(value)},[choices]);
 const insertAxis=useCallback((index:number,value:MiddleDimension)=>setChoices(old=>old.includes(value)||value===endDimension?old:[...old.slice(0,index),value,...old.slice(index)]),[endDimension]);
 const removeAxis=useCallback((index:number)=>setChoices(old=>old.filter((_,i)=>i!==index)),[]);
 const reorderAxis=useCallback((from:number,to:number)=>setChoices(old=>reorderAxes(old,from,to)),[]);
 const moveAxis=useCallback((index:number,direction:number)=>reorderAxis(index,index+direction),[reorderAxis]);
 const axisControls=useMemo(()=>graph?<ParallelAxes axes={graph.axes} width={graph.width} onInsert={insertAxis} onChange={change} onEndChange={changeEnd} onRemove={removeAxis} onMove={moveAxis} onReorder={reorderAxis} materials={materials} materialOptions={materialOptions} onMaterialsChange={setMaterials}/>:null,[graph,insertAxis,change,changeEnd,removeAxis,moveAxis,reorderAxis,materials,materialOptions]);
 const drill=useCallback((ids:string[],label:string)=>{
  const selected=new Set(ids),recipes=current.recipes.filter(r=>selected.has(r.id));
  if(recipes.length===current.recipes.length||!recipes.length)return;
  request.current++;setPreparing(false);setLevels(ls=>[...ls,{label,recipes}]);setDetail(null);setDialogOpen(false);
 },[current.recipes]);
 const closeRecipe=useCallback(()=>{request.current++;setPreparing(false);setDetail(null);setDialogOpen(false)},[]);
 const backToList=useCallback(()=>{request.current++;setPreparing(false);setDetail(null)},[]);
 const selectRecipe=useCallback(async(recipe:Recipe)=>{
  if(!current.recipes.some(row=>row.id===recipe.id))return;
  const ticket=++request.current;
  setDialogOpen(true);setDetail(recipe);setPreparing(true);
  try{const record=await loadSequenceRecipe(recipe);if(ticket===request.current)setDetail(record)}
  finally{if(ticket===request.current)setPreparing(false)}
 },[current.recipes]);
 const openRecipe=useCallback(()=>{
  if(!canInspect)return;
  if(import.meta.env.DEV)performance.mark('popup:request');
  if(current.recipes.length===1){void selectRecipe(current.recipes[0]);return}
  request.current++;setPreparing(false);setDetail(null);setDialogOpen(true);
 },[canInspect,current.recipes,selectRecipe]);
 const goBack=()=>{if(dialogOpen)closeRecipe();else if(levels.length>1)back(levels.length-2)};
 useEffect(()=>{
  const escape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented)return;
   if(event.target instanceof Element&&event.target.closest('select'))return;
   if(dialogOpen||levels.length>1){event.preventDefault();goBack()}
  };
  document.addEventListener('keydown',escape);
  return()=>document.removeEventListener('keydown',escape);
 });
 return <div className="app overview-app ps-app">
  <header><a className="brand" href="./"><span className="brand-mark">◈</span>Cocktail Explorer<span className="brand-dot">.</span></a><span className="header-note">PARALLEL SETS / EXPLORE THE CONNECTIONS</span></header>
  <main><div className="intro"><div><div className="eyebrow">CHOOSE YOUR PERSPECTIVE</div><h1>軸を選んで、<span>カクテルのつながりを探る。</span></h1><p>ベース酒から、材料・技法のつながりへ。中間と最後の軸を変えて、同じレシピを比較します。</p></div><div className="overview-stats"><strong>{current.recipes.length.toLocaleString()}<small>表示中 / 全 {dataset.recipes.length.toLocaleString()} 件</small></strong><span>24cocktails API<br/>PARALLEL SETS</span></div></div>
  <div className="ps-inline-guide"><span>中間軸 <strong>{choices.length}</strong> / {dimensionOptions.length-(endDimension==='cocktail'?0:1)}</span><p>軸間の「＋ 追加」で項目を追加 · 中間軸をドラッグして並べ替え · 軸名から項目・比較する材料を変更</p></div>
  <div className="overview-legend">{Object.entries(colors).map(([base,color])=><span key={base}><i style={{background:color}}/>{base}</span>)}<span className="legend-explanation">帯の太さ＝レシピ件数 · 色＝ベース酒</span></div>
  <div className="explorer-canvas ps-canvas"><div className="nested-title"><div><small>PARALLEL SETS / 同じ集団を複数の軸で比較</small><h2>{levels.length===1?'全体のつながり':`${current.recipes.length.toLocaleString()} 件にフォーカス`}</h2></div><div className="navigation-actions"><button className="back-button" disabled={levels.length===1&&!dialogOpen} onClick={goBack}>← ひとつ戻る <kbd>Esc</kbd></button><button disabled={levels.length===1&&!dialogOpen} onClick={()=>back(0)}>↖ 全体へ戻る</button></div></div>
   <nav className="nested-breadcrumb" aria-label="パラレルセットの階層">{levels.map((level,i)=><span key={i}>{i>0?' › ':''}<button aria-current={i===levels.length-1?'location':undefined} onClick={()=>back(i)} title={level.label}>{short(level.label,22)} <small>({level.recipes.length.toLocaleString()}件)</small></button></span>)}</nav>
   <div className="ps-instructions"><p>線をクリックして関連経路を強調。区間名をクリック、または選択後のボタンで絞り込めます。<br/>各軸は同じレシピを1回ずつ数えます。左右は比較の軸で、材料の投入順ではありません。材料の有無は任意材料も含む掲載内容で判定します。</p><div className="ps-diagram-tools"><span role="status">{graphError||(busy?'グラフを更新中…':'')}</span>{graphError&&<button onClick={retry}>再試行</button>}<AxisAddControl choices={choices} endDimension={endDimension} disabled={busy||!!graphError} onInsert={insertAxis}/></div></div>
   <div className="chart-scroll ps-scroll" ref={chartRef} aria-busy={busy} style={{'--ps-viewport-width':`${availableWidth}px`} as CSSProperties}><div className="ps-chart-body" style={{width:graph?.width??width,minWidth:graph?.width??width}} inert={busy||!!graphError}>{graph?<ParallelSetsChart graph={graph} onDrill={drill} onOpenRecipe={openRecipe}>{axisControls}</ParallelSetsChart>:<div className="ps-graph-placeholder">グラフを作成しています…</div>}</div></div>
   <div className="ps-chart-note">同じカテゴリでも、帯はそれまでに通った軸の組み合わせごとに分かれます。途中の軸で経路が入れ替わることはありません。多い値は名前の範囲などに集約し、選択すると内側を展開します。</div>
   {current.recipes.length===1&&<div className="ps-recipe-detail"><div><strong>{current.recipes[0].name}</strong><span>{current.recipes[0].base} · 度数 {formatAbv(current.recipes[0].abv)} · {current.recipes[0].method}</span></div><button onClick={openRecipe}>カクテル情報を見る</button></div>}
   {canInspect&&current.recipes.length>1&&<div className="ps-recipe-detail"><div><strong>設置したすべての軸で同じ値になる{current.recipes.length.toLocaleString()}件</strong><span>帯や区間名からも、カクテルの一覧を開けます。</span></div><button onClick={openRecipe}>カクテル一覧を見る（{current.recipes.length.toLocaleString()}件）</button></div>}
  </div><div className="overview-footnote"><span>全 {dataset.recipes.length.toLocaleString()} 件を保持 · 取得 {new Date(dataset.fetchedAt).toLocaleDateString('ja-JP')} · 材料の分類・ベース材料の推定は行いません。</span><a href="https://24cocktails.com/developers.html" target="_blank" rel="noreferrer">24cocktails API ↗</a></div></main>
  {(canInspect||dialogOpen)&&<RecipeDialog open={dialogOpen} recipes={dialogRecipes} recipe={detail} preparing={preparing} onSelect={recipe=>void selectRecipe(recipe)} onBack={backToList} onClose={closeRecipe}/>}
 </div>;
}
export function ParallelSetsApp(){const [dataset,setDataset]=useState<Dataset|null>(null),[error,setError]=useState('');useEffect(()=>{let active=true;loadDataset().then(data=>{if(active)setDataset(data)}).catch(e=>{if(active)setError(String(e))});return()=>{active=false}},[]);return dataset?<ParallelExplorer dataset={dataset}/>:<main role="status"><h1>Cocktail Explorer</h1><p>{error||'APIデータからパラレルセットを作成しています…'}</p>{error&&<button onClick={()=>location.reload()}>再読み込み</button>}</main>}

