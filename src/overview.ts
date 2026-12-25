import type {Recipe} from './data';
import type {GraphNode,GraphLink} from './model';
import {allIngredientKeys,allIngredientLabel,inferPatterns} from './patterns';
export function recipeGroups(input:Recipe[]){
 const groups=new Map<string,Recipe[]>();
 for(const r of new Map(input.map(r=>[r.id,r])).values()){const k=JSON.stringify(allIngredientKeys(r));const rs=groups.get(k)??[];rs.push(r);groups.set(k,rs)}
 return [...groups.entries()].sort((a,b)=>new Set(b[1].map(r=>r.base)).size-new Set(a[1].map(r=>r.base)).size||b[1].length-a[1].length||a[0].localeCompare(b[0]));
}
export function ingredientLabel(r:Recipe){return allIngredientLabel(r)}
export function buildOverview(input:Recipe[],sharedOnly=false){
 const unique=[...new Map(input.map(r=>[r.id,r])).values()];
 const groups=recipeGroups(unique);const patterns=inferPatterns(input);
 const included=new Set(unique.filter(r=>patterns.assignments.get(r.id)!.keys.length===2).map(r=>r.id));
 const displayed=sharedOnly?unique.filter(r=>included.has(r.id)):unique;
 const catKey=(r:Recipe)=>patterns.assignments.get(r.id)!.key;
 const counts=new Map<string,number>();for(const r of displayed){const key=catKey(r);counts.set(key,(counts.get(key)??0)+1)}
 const topCats=new Set([...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,7).map(([key])=>key));
 const cohorts=new Map<string,{recipes:Recipe[];sets:Set<string>}>();
 for(const r of displayed){const key=topCats.has(catKey(r))?catKey(r):'other';const cohort=cohorts.get(key)??{recipes:[],sets:new Set<string>()};cohort.recipes.push(r);cohort.sets.add(JSON.stringify(allIngredientKeys(r)));cohorts.set(key,cohort)}
 const nodes=new Map<string,GraphNode>();const links=new Map<string,GraphLink>();
 for(const r of displayed){
  const category=catKey(r),key=topCats.has(category)?category:'other',cohort=cohorts.get(key)!;
  const ids=[`base:${r.base}`,`pattern:${key}`,`mix:${key}`,`cocktails:${key}`];
  const labels=[r.base,topCats.has(category)?patterns.assignments.get(r.id)!.label:`その他の共通材料パターン（${counts.size-topCats.size} 種類）`,`全材料セット（${cohort.sets.size.toLocaleString()} 種類）`,`${cohort.recipes[0].name}${cohort.recipes.length>1?` など${cohort.recipes.length.toLocaleString()}件`:''}`];
  ids.forEach((id,stage)=>{if(!nodes.has(id))nodes.set(id,{id,label:labels[stage],stage,recipeIds:[],base:stage===0?r.base:undefined});nodes.get(id)!.recipeIds.push(r.id)});
  for(let i=0;i<3;i++){const source=ids[i],target=ids[i+1],key=JSON.stringify([source,target,r.base]);if(!links.has(key))links.set(key,{source,target,value:0,recipeIds:[],base:r.base});const l=links.get(key)!;l.value++;l.recipeIds.push(r.id)}
 }
 return {nodes:[...nodes.values()],links:[...links.values()],displayed,total:unique.length,sharedCount:included.size,sharedGroups:patterns.patternCount,groupCount:groups.length};
}
export function buildNativeDetail(input:Recipe[]){
 const displayed=[...new Map(input.map(r=>[r.id,r])).values()];const patterns=inferPatterns(displayed);
 const nodes=new Map<string,GraphNode>(),links=new Map<string,GraphLink>();
 for(const r of displayed){const p=patterns.assignments.get(r.id)!,mix=JSON.stringify(allIngredientKeys(r));
  const ids=[`base:${r.base}`,`pattern:${p.key}`,`mix:${mix}`,`recipe:${r.id}`];const labels=[r.base,p.label,ingredientLabel(r),r.name];
  ids.forEach((id,stage)=>{if(!nodes.has(id))nodes.set(id,{id,label:labels[stage],stage,recipeIds:[],base:stage===0?r.base:undefined});nodes.get(id)!.recipeIds.push(r.id)});
  for(let i=0;i<3;i++){const source=ids[i],target=ids[i+1],key=JSON.stringify([source,target,r.base]);if(!links.has(key))links.set(key,{source,target,value:0,recipeIds:[],base:r.base});const l=links.get(key)!;l.value++;l.recipeIds.push(r.id)}
 }
 return {nodes:[...nodes.values()],links:[...links.values()],displayed,total:displayed.length};
}
