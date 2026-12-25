import {useEffect,useMemo,useState,type MouseEvent} from 'react';
import {sankey,sankeyLinkHorizontal,type SankeyNode} from 'd3-sankey';
import {loadDataset,type Dataset,type Recipe} from './data';
import {colors,type GraphNode,type GraphLink} from './model';
import {buildOverview} from './overview';
import {NestedExplorer} from './NestedExplorer';
import {navigateCanvas} from './navigation';
type N=SankeyNode<GraphNode,GraphLink>;
function short(s:string,length=24){return s.length>length?s.slice(0,length-1)+'…':s}
function Explorer({dataset}:{dataset:Dataset}){
 const [shared,setShared]=useState(false);
 const graph=useMemo(()=>buildOverview(dataset.recipes,shared),[dataset,shared]);
 const layout=useMemo(()=>sankey<GraphNode,GraphLink>().nodeId(n=>n.id).nodeWidth(7).nodePadding(40).nodeAlign(n=>n.stage).extent([[8,22],[1160,610]]).iterations(64)({nodes:graph.nodes.map(n=>({...n})),links:graph.links.map(l=>({...l}))}),[graph]);
 const [selection,setSelection]=useState<{ids:string[];label:string}|null>(null);
 const [focus,setFocus]=useState<Recipe[]|null>(null);
 const [tip,setTip]=useState<{text:string;count:number;x:number;y:number}|null>(null);
 const selectedIds=useMemo(()=>new Set(focus?.map(r=>r.id)??selection?.ids??[]),[focus,selection]);
 const originRecipes=useMemo(()=>{const ids=new Set(selection?.ids);return dataset.recipes.filter(r=>ids.has(r.id))},[selection,dataset]);
 const close=()=>{setTip(null);navigateCanvas(()=>{setSelection(null);setFocus(null)})};
 const choose=(ids:string[],label:string)=>{setTip(null);navigateCanvas(()=>{setSelection(s=>s?.label===label?null:{ids,label});setFocus(null)})};
 const changeScope=(value:boolean)=>{setTip(null);navigateCanvas(()=>{setShared(value);setSelection(null);setFocus(null)})};
 const active=(ids:string[])=>!selection||ids.some(id=>selectedIds.has(id));
 const hover=(e:MouseEvent,text:string,count:number)=>setTip({text,count,x:Math.max(8,Math.min(e.clientX+12,window.innerWidth-300)),y:Math.max(8,Math.min(e.clientY+12,window.innerHeight-140))});
 return <div className="app overview-app" onKeyDown={e=>{if(e.key==='Escape')close()}}>
  <header><a className="brand" href="./"><span className="brand-mark">◈</span>Cocktail Explorer<span className="brand-dot">.</span></a><span className="header-note">OVERVIEW → SELECT → EXPLORE</span></header>
  <main><div className="intro"><div><div className="eyebrow">INGREDIENTS & CONNECTIONS</div><h1>材料でつながる、<span>カクテルの全体像。</span></h1><p>帯や材料群を選ぶと、同じ画面でレシピと作る順番を確認できます。</p></div><div className="overview-stats"><strong>{(selection?(focus?.length??selection.ids.length):graph.displayed.length).toLocaleString()}<small>図のカクテル件数</small></strong><span>API取得 {dataset.exported.toLocaleString()} 件<br/>出典のベース分類と材料をそのまま使用</span></div></div>
  <div className="overview-controls"><div className="scope-buttons" role="group" aria-label="俯瞰する範囲"><button aria-pressed={!shared} onClick={()=>changeScope(false)}>全体 {dataset.recipes.length.toLocaleString()}件</button><button aria-pressed={shared} onClick={()=>changeScope(true)}>共通する2材料に注目 {graph.sharedCount.toLocaleString()}件</button></div><span>{graph.sharedGroups} 組の代表パターン · 手作業の材料分類なし</span><button disabled={!selection} onClick={close}>↺ 選択を解除</button></div>
  <div className="overview-legend">{Object.entries(colors).map(([base,color])=><span key={base}><i style={{background:color}}/>{base}</span>)}<span className="legend-explanation">太さ＝現在の図のカクテル件数 · 色＝ベース酒</span></div>
  <div className="explorer-canvas">
  {selection?<NestedExplorer key={selection.label} recipes={originRecipes} label={selection.label} onClose={close} onActive={setFocus}/>:<section className="overview-scene">
  <div className="nested-title"><div><small>OVERVIEW / 全体を俯瞰</small><h2>{shared?'共通する2材料のつながり':'全体のつながり'}</h2></div><div className="navigation-actions"><button className="back-button" disabled>← ひとつ戻る <kbd>Esc</kbd></button><button disabled>↖ 全体へ戻る</button></div></div>
  <nav className="nested-breadcrumb" aria-label="サンキーの階層"><button aria-current="location" disabled>全体 {shared?'· 共通する材料':''}</button></nav>
  <div className="nested-content"><div className="nested-guide"><p>ベース酒から材料群、カクテルへ。気になるノードや帯を選ぶと、その範囲に絞って展開します。<br/>全材料を使用し、同じレシピで一緒に使われる材料を抽出しています。投入順ではありません。</p><div><button disabled>ノードや帯を選択して詳しく見る</button></div></div>
  <div className="chart-scroll overview-chart"><div className="chart-inner"><div className="columns">{[['01','ベース酒','BASE'],['02','共通する材料パターン','OBSERVED PAIR'],['03','レシピの全材料セット','FULL INGREDIENT SET'],['04','カクテル群','RECIPES']].map(([n,label,en])=><div key={n}><span>{n}</span><div>{label}<small>{en}</small></div></div>)}</div>
  <svg viewBox="0 0 1440 635" role="group" aria-label="比較可能なカクテル全体の材料の組み合わせ。ノードと帯を選択して詳細を確認" onClick={close}>
   {layout.links.map((l,i)=>{const label=`${(l.source as N).label} → ${(l.target as N).label}（${l.base}）`;return <path key={i} className="flow" d={sankeyLinkHorizontal()(l)??''} fill="none" stroke={colors[l.base]} strokeWidth={Math.max(1,l.width??1)} opacity={active(l.recipeIds)? (selection ? 0.68 : 0.3) : 0.035} role="button" tabIndex={0} aria-label={`${label}：${l.value}件`} onClick={e=>{e.stopPropagation();choose(l.recipeIds,label)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(l.recipeIds,label)}}} onMouseMove={e=>hover(e,label,l.value)} onMouseLeave={()=>setTip(null)}><title>{label}：{l.value}件</title></path>})}
   {layout.nodes.map(n=><g key={n.id} className="node" role="button" tabIndex={0} aria-label={`${n.label}：${n.recipeIds.length}件`} opacity={active(n.recipeIds)?1:.15} onClick={e=>{e.stopPropagation();choose(n.recipeIds,n.label)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(n.recipeIds,n.label)}}} onMouseMove={e=>hover(e,n.label,n.recipeIds.length)} onMouseLeave={()=>setTip(null)}><rect x={n.x0} y={n.y0} width={7} height={Math.max(1,n.y1!-n.y0!)} fill={n.base?colors[n.base]:'#b9c8b3'} rx={2}/><rect x={n.x0} y={n.y0!-12} width={250} height={Math.max(30,n.y1!-n.y0!)} fill="transparent"/><text x={n.x1!+12} y={(n.y0!+n.y1!)/2-3} stroke="#101818" strokeWidth={4} paintOrder="stroke"><tspan>{short(n.label,n.stage===3?20:23)}</tspan><tspan x={n.x1!+12} dy="1.5em" className="node-count">{n.recipeIds.length.toLocaleString()} 件{n.id.endsWith(':other')?' · 選択して図を展開':''}</tspan></text><title>{n.label}：{n.recipeIds.length}件</title></g>)}
  </svg></div></div><p className="nested-hint">材料パターンは2種類以上のベース・3件以上で実際に共用される1〜2材料。複数一致する場合は代表1つに集約し、レシピを重複計上しません。</p></div></section>}
  </div>
  <div className="overview-footnote"><span>「その他」は表示上の集約です。選択すると実際の全材料セットまで展開します。ベース材料の推定・除外や、材料カテゴリーへの分類は行っていません。</span><span>全 {dataset.recipes.length.toLocaleString()} 件を保持 · 取得 {new Date(dataset.fetchedAt).toLocaleDateString('ja-JP')} · <a href="https://24cocktails.com/developers.html" target="_blank" rel="noreferrer">24cocktails API ↗</a></span></div>
  </main>

  {tip&&!selection&&<div className="tooltip" role="tooltip" style={{left:tip.x,top:tip.y}}>{tip.text}<strong>{tip.count.toLocaleString()}<small>カクテル</small></strong></div>}
 </div>;
}
export function OverviewApp(){const [dataset,setDataset]=useState<Dataset|null>(null);const [error,setError]=useState('');useEffect(()=>{let active=true;loadDataset().then(d=>{if(active)setDataset(d)}).catch(e=>{if(active)setError(String(e))});return()=>{active=false}},[]);return dataset?<Explorer dataset={dataset}/>:<main role="status"><h1>Cocktail Explorer</h1><p>{error||'公式APIの取得済みデータから全体図を作成しています…'}</p>{error&&<button onClick={()=>location.reload()}>再読み込み</button>}</main>}






