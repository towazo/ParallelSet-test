import type {Recipe} from './data';
import {type GraphNode,type GraphLink} from './model';
import {recipeGroups,ingredientLabel,buildNativeDetail} from './overview';
import {inferPatterns} from './patterns';
export function buildNested(input:Recipe[]){
 const displayed=[...new Map(input.map(r=>[r.id,r])).values()];
 const groups=recipeGroups(displayed);
 if(displayed.length<=24)return {...buildNativeDetail(displayed),description:'出典の全材料セットと、実際のカクテルまで展開しています。'};
 const sets=groups.map(([key,rs])=>({keys:JSON.parse(key) as string[],recipes:rs}));
 let prefix=0;
 while(sets[0]?.keys[prefix]&&sets.every(s=>s.keys[prefix]===sets[0].keys[prefix]))prefix++;
 const names=new Map(displayed.flatMap(r=>r.items!.map(i=>[i.key,i.name] as const)));
 const branches=new Map<string,Recipe[]>();
 for(const set of sets){const key=set.keys[prefix]??'END';branches.set(key,[...(branches.get(key)??[]),...set.recipes])}
 const sorted=[...branches.entries()].sort((a,b)=>(names.get(a[0])??a[0]).localeCompare(names.get(b[0])??b[0],'ja'));
 const chunkSize=Math.max(1,Math.ceil(sorted.length/10));
 let buckets:{label:string;recipes:Recipe[]}[]=[];
 for(let i=0;i<sorted.length;i+=chunkSize){const part=sorted.slice(i,i+chunkSize);const label=part.length===1?(part[0][0]==='END'?'共通の副材料だけ':`${names.get(part[0][0])??part[0][0]} を含む組み合わせ`):`材料名 ${names.get(part[0][0])??part[0][0]} 〜 ${names.get(part.at(-1)![0])??part.at(-1)![0]}（${part.length} 分岐）`;buckets.push({label,recipes:part.flatMap(([,rs])=>rs)})}
 if(groups.length===1){const ordered=[...displayed].sort((a,b)=>a.name.localeCompare(b.name,'ja'));const size=Math.ceil(ordered.length/10);buckets=[];for(let i=0;i<ordered.length;i+=size){const rs=ordered.slice(i,i+size);buckets.push({label:`カクテル名 ${rs[0].name} 〜 ${rs.at(-1)!.name}`,recipes:rs})}}
 const bucketById=new Map(buckets.flatMap((b,i)=>b.recipes.map(r=>[r.id,i] as const)));
 const patterns=inferPatterns(displayed);
 const catKey=(r:Recipe)=>patterns.assignments.get(r.id)!.key;
 const counts=new Map<string,number>();for(const r of displayed){const key=catKey(r);counts.set(key,(counts.get(key)??0)+1)}
 const top=new Set([...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,7).map(([key])=>key));
 const nodes=new Map<string,GraphNode>();const links=new Map<string,GraphLink>();
 for(const r of displayed){const b=bucketById.get(r.id)!,category=catKey(r),bucket=buckets[b];
  const ids=[`base:${r.base}`,top.has(category)?`cat:${category}`:'cat:other',groups.length===1?'mix:single':`bucket:${b}`,`result:${b}`];
  const labels=[r.base,top.has(category)?patterns.assignments.get(r.id)!.label:`その他の共通材料パターン（${counts.size-top.size}種類）`,groups.length===1?ingredientLabel(r):bucket.label,`${bucket.recipes[0].name} ほか${bucket.recipes.length-1}件`];
  ids.forEach((id,stage)=>{if(!nodes.has(id))nodes.set(id,{id,label:labels[stage],stage,recipeIds:[],base:stage===0?r.base:undefined});nodes.get(id)!.recipeIds.push(r.id)});
  for(let i=0;i<3;i++){const source=ids[i],target=ids[i+1],key=JSON.stringify([source,target,r.base]);if(!links.has(key))links.set(key,{source,target,value:0,recipeIds:[],base:r.base});const l=links.get(key)!;l.value++;l.recipeIds.push(r.id)}
 }
 const common=sets[0]?.keys.slice(0,prefix).map(k=>names.get(k)??k).join(' ＋ ');
 return {nodes:[...nodes.values()],links:[...links.values()],displayed,total:displayed.length,description:common?`この範囲の共通材料：${common}。残りの実材料でさらに分岐します。`:'原データの材料集合を名前順の分岐に集約しています。選択すると、さらに詳しいサンキーに展開します。'};
}
