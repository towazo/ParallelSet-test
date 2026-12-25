import {useMemo,useState} from 'react';
import {sankey,sankeyLinkHorizontal,type SankeyNode} from 'd3-sankey';
import type {Recipe} from './data';
import {colors,type GraphNode,type GraphLink} from './model';
import {buildSequence,wrapStep} from './sequence';
type N=SankeyNode<GraphNode,GraphLink>;
export function SequencePanel({recipes}:{recipes:Recipe[]}){
 const data=useMemo(()=>recipes.filter(r=>r.steps?.length).slice(0,4),[recipes]);
 const graph=useMemo(()=>buildSequence(data),[data]);
 const width=Math.max(1100,(graph.lastStage+1)*240),height=Math.max(450,data.length*140);
 const layout=useMemo(()=>sankey<GraphNode,GraphLink>().nodeId(n=>n.id).nodeAlign(n=>n.stage).nodeWidth(7).nodePadding(70).extent([[8,35],[width-220,height-25]]).iterations(48)({nodes:graph.nodes.map(n=>({...n})),links:graph.links.map(l=>({...l}))}),[graph,width,height]);
 const [selected,setSelected]=useState<{ids:string[];key:string}|null>(null);
 const [tip,setTip]=useState<{text:string;count:number;x:number;y:number}|null>(null);
 const choose=(ids:string[],key:string)=>setSelected(s=>s?.key===key?null:{ids,key});
 const active=(ids:string[])=>!selected||ids.some(id=>selected.ids.includes(id));
 const show=(e:React.MouseEvent,text:string,count:number)=>setTip({text,count,x:Math.max(8,Math.min(e.clientX+12,window.innerWidth-310)),y:Math.max(8,Math.min(e.clientY+12,window.innerHeight-230))});
 if(!data.length)return <p className="view-explanation">比較可能な順序付き手順がありません。組み合わせ表示を利用してください。</p>;
 return <section aria-label="調製手順のサンキーダイアグラム" onKeyDown={e=>{if(e.key==='Escape')setSelected(null)}}>
  <div className="comparison-bar"><div><strong>選んだカクテルの作る順番</strong><span>{data.length} 件を比較 · {data.filter(r=>r.stepSource==='api').length} 件は個別API、{data.filter(r=>r.stepSource!=='api').length} 件は英語原文です。</span></div></div>
  <div className="sequence-toolbar"><span>左から、出典に記載された手順の順番。横方向は所要時間を表しません。</span><button disabled={!selected} onClick={()=>setSelected(null)}>↺ 手順の選択を解除</button></div>
  <div className="chart-scroll sequence-scroll"><div style={{width,minWidth:width}}><div className="step-columns" style={{gridTemplateColumns:`repeat(${graph.lastStage+1},1fr)`}}>{Array.from({length:graph.lastStage+1},(_,i)=><div key={i}>{i===0?'ベース酒':i===graph.lastStage?'カクテル':`手順 ${i}`}<small>{i===0?'BASE':i===graph.lastStage?'COCKTAIL':`STEP ${i}`}</small></div>)}</div>
  <svg className="sequence-svg" style={{height,width,minHeight:height,maxHeight:'none'}} viewBox={`0 0 ${width} ${height}`} aria-label="出典の順序付き手順。省略された文章はホバーで確認できます" role="group" onClick={()=>setSelected(null)}>
   {layout.links.map((l,i)=><path key={i} d={sankeyLinkHorizontal()(l)??''} className="flow" fill="none" stroke={colors[l.base]} strokeWidth={l.width} opacity={active(l.recipeIds) ? (selected ? 0.7 : 0.3) : 0.04} role="button" tabIndex={0} aria-label={`${(l.source as N).label} → ${(l.target as N).label}：${l.value}件`} onClick={e=>{e.stopPropagation();choose(l.recipeIds,`link${i}`)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(l.recipeIds,`link${i}`)}}} onMouseMove={e=>show(e,`${(l.source as N).label} → ${(l.target as N).label}`,l.value)} onMouseLeave={()=>setTip(null)}/>)}
   {layout.nodes.map(n=><g key={n.id} className="node" opacity={active(n.recipeIds)?1:.15} role="button" tabIndex={0} aria-label={`${n.label}：${n.recipeIds.length}件`} onClick={e=>{e.stopPropagation();choose(n.recipeIds,n.id)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(n.recipeIds,n.id)}}} onMouseMove={e=>show(e,n.label,n.recipeIds.length)} onMouseLeave={()=>setTip(null)}><rect x={n.x0} y={n.y0} width={7} height={n.y1!-n.y0!} rx={2} fill={n.base?colors[n.base]:'#becab7'}/><rect x={n.x0} y={n.y0} width={210} height={n.y1!-n.y0!} fill="transparent"/><text x={n.x1!+10} y={(n.y0!+n.y1!)/2} stroke="#101818" strokeWidth={4} paintOrder="stroke">{wrapStep(n.label).map((s,i,lines)=><tspan key={i} x={n.x1!+10} dy={i===0?`${-(lines.length-1)*.67}em`:'1.35em'}>{s}</tspan>)}</text><title>{n.label}</title></g>)}
  </svg></div></div>
  <div className="chart-bottom"><span>{selected?`${selected.ids.length} 件の実際の手順経路を強調中`:'同じ手順番号で文章が完全一致するノードだけを集約しています。'}</span><span>帯の太さ = この画面のレシピ件数</span></div>
  <p className="sequence-caveat">「まとめて加える」「最初の3材料」などの記載から、材料1つずつの投入順は推定していません。手順の少ないレシピは、その最後の手順から完了へ進みます。図の列数を合わせるための架空の工程はありません。</p>
  <details className="source-recipes"><summary>元の材料一覧と手順の全文を確認（材料番号は出典の掲載順）</summary><div className="recipe-sources">{data.map(r=><article key={r.id}><h3 style={{color:colors[r.base]}}>{r.name} <small>{r.base}</small></h3><p>{r.stepSource==='api'?'個別APIの記載':'一括APIの英語原文'}</p><h4>材料 · 分量</h4><ol>{r.ingredients.map((v,i)=><li key={i}>{v}</li>)}</ol><h4>作る順番</h4><ol>{r.steps!.map((s,i)=><li key={i}>{s}</li>)}</ol><a href={r.url} target="_blank" rel="noreferrer">24cocktails の元レシピ ↗</a></article>)}</div></details>
  {tip&&<div className="tooltip sequence-tip" role="tooltip" style={{left:tip.x,top:tip.y}}>{tip.text}<strong>{tip.count}<small>カクテル</small></strong></div>}
 </section>;
}

