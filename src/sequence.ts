import type {Recipe} from './data';
import type {GraphNode,GraphLink} from './model';
export function buildSequence(input:Recipe[]){
 const displayed=[...new Map(input.map(r=>[r.id,r])).values()].filter(r=>r.steps?.length);
 const lastStage=Math.max(0,...displayed.map(r=>r.steps!.length))+1;
 const nodes=new Map<string,GraphNode>();const links=new Map<string,GraphLink>();
 for(const r of displayed){
  const path=[{id:`base:${r.base}`,stage:0,label:r.base},...r.steps!.map((step,i)=>({id:JSON.stringify(['step',i+1,step.trim().replace(/\s+/g,' ')]),stage:i+1,label:step})),{id:`done:${r.id}`,stage:lastStage,label:r.name}];
  path.forEach(n=>{if(!nodes.has(n.id))nodes.set(n.id,{...n,recipeIds:[],base:n.stage===0?r.base:undefined});nodes.get(n.id)!.recipeIds.push(r.id)});
  for(let i=0;i<path.length-1;i++){const source=path[i].id,target=path[i+1].id,key=JSON.stringify([source,target,r.base]);if(!links.has(key))links.set(key,{source,target,base:r.base,value:0,recipeIds:[]});const l=links.get(key)!;l.value++;l.recipeIds.push(r.id)}
 }
 return {nodes:[...nodes.values()],links:[...links.values()],displayed,lastStage};
}
const cache=new Map<string,Promise<Recipe>>();
export function loadSequenceRecipe(recipe:Recipe){
 if(!cache.has(recipe.id))cache.set(recipe.id,(async()=>{
  try{const response=await fetch(`https://24cocktails.com/api/v1/recipe/${encodeURIComponent(recipe.id)}?lang=ja`,{signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error(String(response.status));const raw=await response.json();
   if(!Array.isArray(raw.steps)||!raw.steps.length||!raw.steps.every((s:unknown)=>typeof s==='string'&&s.trim())||raw.slug!==recipe.id||!Array.isArray(raw.ingredients)||!raw.ingredients.length)throw new Error('形式不正');
   const normalize=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
   if(!recipe.sourceIngredientNames||raw.ingredients.length!==recipe.items?.length||!raw.ingredients.every((item:{name:string;key:string},i:number)=>item.key===recipe.items![i].key||normalize(item.name)===normalize(recipe.sourceIngredientNames![i])))throw new Error('材料または掲載順が保存版と異なります');
   // 手順中の「最初のn材料」を参照できるよう、同じAPI応答の材料一覧を保持。
   return {...recipe,steps:raw.steps as string[],ingredients:raw.ingredients.map((i:{name:string;amount:string})=>`${i.name} ${i.amount??''}`.trim()),url:raw.url??recipe.url,stepSource:'api' as const};
  }catch{cache.delete(recipe.id);return recipe}
 })());return cache.get(recipe.id)!;
}
export function wrapStep(text:string){const size=/[\u3000-\u9fff]/.test(text)?17:30;const chars=Array.from(text);const lines=[];while(chars.length)lines.push(chars.splice(0,size).join(''));return lines.length>4?[...lines.slice(0,3),lines[3].slice(0,-1)+'…']:lines}
