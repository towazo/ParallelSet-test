import {useEffect,useMemo,useRef,useState,type MouseEvent} from 'react';
import {sankey,sankeyLinkHorizontal,type SankeyNode} from 'd3-sankey';
import type {Recipe} from './data';
import {colors,type GraphNode,type GraphLink} from './model';
import {buildNested} from './nested';
import {SequencePanel} from './SequencePanel';
import {loadSequenceRecipe} from './sequence';
import {navigateCanvas} from './navigation';
type N=SankeyNode<GraphNode,GraphLink>;
export function NestedExplorer({recipes,label,onClose,onActive}:{recipes:Recipe[];label:string;onClose:()=>void;onActive:(rs:Recipe[])=>void}){
 const [levels,setLevels]=useState([{recipes,label}]);const current=levels.at(-1)!;
 const [steps,setSteps]=useState(false);
 const [preparing,setPreparing]=useState(false);
 const [prepared,setPrepared]=useState<Recipe[]>([]);
 const request=useRef(0);
 const [tip,setTip]=useState<{text:string;count:number;x:number;y:number}|null>(null);
 useEffect(()=>()=>{request.current++},[]);
 const graph=useMemo(()=>buildNested(current.recipes),[current]);
 const height=625;
 const layout=useMemo(()=>sankey<GraphNode,GraphLink>().nodeId(n=>n.id).nodeAlign(n=>n.stage).nodeWidth(7).nodePadding(22).extent([[8,22],[1160,610]]).iterations(64)({nodes:graph.nodes.map(n=>({...n})),links:graph.links.map(l=>({...l}))}),[graph]);
 const cancelPreparation=()=>{request.current++;setPreparing(false);setTip(null)};
 const openSteps=async(rs=current.recipes,path=levels)=>{
  const ticket=++request.current;setPreparing(true);setTip(null);
  const data=await Promise.all(rs.filter(r=>r.steps?.length).slice(0,4).map(loadSequenceRecipe));
  if(ticket!==request.current)return;
  navigateCanvas(()=>{if(ticket!==request.current)return;setPrepared(data);setLevels(path);setSteps(true);setPreparing(false);onActive(rs)});
 };
 const drill=(ids:string[],name:string)=>{
  const selected=new Set(ids);const rs=current.recipes.filter(r=>selected.has(r.id));
  if(!rs.length)return;if(rs.length===current.recipes.length){if(rs.length<=4&&rs.some(r=>r.steps?.length))void openSteps();return}
  const path=[...levels,{recipes:rs,label:name}];
  if(rs.length===1&&rs[0].steps?.length){void openSteps(rs,path);return}
  cancelPreparation();navigateCanvas(()=>{setLevels(path);setSteps(false);onActive(rs)});
 };
 const back=(i:number)=>{cancelPreparation();navigateCanvas(()=>{setLevels(ls=>ls.slice(0,i+1));setSteps(false);onActive(levels[i].recipes)})};
 const closeAll=()=>{cancelPreparation();onClose()};
 const backToMaterials=()=>{cancelPreparation();navigateCanvas(()=>setSteps(false))};
 const goBack=()=>{if(steps)backToMaterials();else if(levels.length>1)back(levels.length-2);else closeAll()};
 const hover=(e:MouseEvent,text:string,count:number)=>setTip({text,count,x:Math.max(8,Math.min(e.clientX+12,window.innerWidth-310)),y:Math.max(8,Math.min(e.clientY+12,window.innerHeight-170))});
 const short=(s:string,max=22)=>s.length>max?s.slice(0,max-1)+'…':s;
 return <section className="nested-window" aria-label="選択範囲のサンキーダイアグラム" aria-busy={preparing} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();goBack()}}}>
  <div className="nested-title"><div><small>FOCUS / 選択範囲を展開</small><h2>{steps?'作る順番':`${current.recipes.length.toLocaleString()} 件のつながり`}</h2></div><div className="navigation-actions"><button className="back-button" onClick={goBack}>← ひとつ戻る <kbd>Esc</kbd></button><button aria-label="全体のサンキーに戻る" onClick={closeAll}>↖ 全体へ戻る</button></div></div>
  <nav className="nested-breadcrumb" aria-label="サンキーの階層"><button onClick={closeAll}>全体</button>{levels.map((level,i)=><span key={i}> › <button onClick={()=>back(i)} aria-current={i===levels.length-1?'location':undefined} title={level.label}>{short(level.label,24)} <small>({level.recipes.length}件)</small></button></span>)}{steps&&<span> › 調製手順</span>}</nav>
  <div className="nested-content"><div className="nested-guide"><p aria-live="polite">{preparing?'調製手順を準備しています。表示中の図を保ったまま、取得後に切り替えます。':steps?'出典に記載された調製手順の順番を表示します。材料一覧の並びから、投入順を推定していません。':<>{graph.description}<br/>材料名の分岐は集合を整理するためのもので、投入順ではありません。</>}</p><div>{steps?<button onClick={backToMaterials}>← 材料のサンキーに戻る</button>:<button disabled={preparing||current.recipes.length>4||!current.recipes.some(r=>r.steps?.length)} onClick={()=>void openSteps()}>{preparing?'手順を準備中…':current.recipes.length>4?'4件以下に絞ると調製手順を比較できます':`この${current.recipes.length}件の調製手順をサンキーで比較 →`}</button>}</div></div>
   {steps?<SequencePanel recipes={prepared}/>:<><div className="chart-scroll nested-chart"><div className="chart-inner"><div className="columns">{[['ベース酒','BASE'],['共通する材料パターン','OBSERVED PAIR'],['全材料セット・材料名の分岐','FULL INGREDIENT SET'],['カクテル','RECIPES']].map(([name,en],i)=><div key={name}><span>0{i+1}</span><div>{name}<small>{en}</small></div></div>)}</div><svg viewBox={`0 0 1440 ${height+10}`} style={{minHeight:0,maxHeight:'none'}} role="group" aria-label="選択範囲の材料サンキー。ノードや帯を選ぶとさらに展開します">
    {layout.links.map((l,i)=><path key={i} className="flow" d={sankeyLinkHorizontal()(l)??''} fill="none" stroke={colors[l.base]} strokeWidth={Math.max(1,l.width??1)} opacity={.45} role="button" tabIndex={0} aria-label={`${(l.source as N).label} → ${(l.target as N).label}：${l.value}件をさらに展開`} onClick={()=>drill(l.recipeIds,`${(l.target as N).label}（${l.base}）`)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();drill(l.recipeIds,(l.target as N).label)}}} onMouseMove={e=>hover(e,`${(l.source as N).label} → ${(l.target as N).label}`,l.value)} onMouseLeave={()=>setTip(null)}/>)}
    {layout.nodes.map(n=><g key={n.id} className="node" role="button" tabIndex={0} aria-label={`${n.label}：${n.recipeIds.length}件をさらに展開`} onClick={()=>drill(n.recipeIds,n.label)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();drill(n.recipeIds,n.label)}}} onMouseMove={e=>hover(e,n.label,n.recipeIds.length)} onMouseLeave={()=>setTip(null)}><rect x={n.x0} y={n.y0} width={7} height={Math.max(1,n.y1!-n.y0!)} rx={2} fill={n.base?colors[n.base]:'#bdd0ae'}/><rect x={n.x0} y={n.y0!-8} width={250} height={Math.max(25,n.y1!-n.y0!)} fill="transparent"/><text x={n.x1!+10} y={(n.y0!+n.y1!)/2-4} stroke="#142019" strokeWidth={4} paintOrder="stroke"><tspan>{short(n.label,n.stage===3?19:23)}</tspan><tspan x={n.x1!+10} dy="1.4em" className="node-count">{n.recipeIds.length} 件 · {n.recipeIds.length===1?'手順を見る':'さらに内側へ'}</tspan></text><title>{n.label}</title></g>)}
   </svg></div></div><p className="nested-hint">帯の太さはこの枠内の件数です。上の階層名を選ぶと元の範囲へ戻れます。レシピ名を選ぶと、そのカクテルの実際の調製手順が開きます。</p></>}
  </div>{tip&&!steps&&<div className="tooltip" role="tooltip" style={{left:tip.x,top:tip.y}}>{tip.text}<strong>{tip.count}<small>カクテル</small></strong></div>}
 </section>;
}

