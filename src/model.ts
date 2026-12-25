import type { Recipe } from './data';
export const colors: Record<string,string> = {'ジン':'#79bba8','ラム':'#d3aa6f','ウォッカ':'#8dabe0','テキーラ':'#b9c977','ブランデー':'#cf8b78','ウイスキー':'#b69bc9','その他':'#a5b6a0','ノンアルコール':'#83bdc7'};
const aliases: Record<string,string> = {'ライム・ジュース':'ライムジュース','レモン・ジュース':'レモンジュース','砂糖シロップ':'シュガーシロップ','炭酸水':'ソーダ','コアントロー':'ホワイトキュラソー'};
const categories: Record<string,string> = {'ジン':'スピリッツ','ホワイトラム':'スピリッツ','ウォッカ':'スピリッツ','テキーラ':'スピリッツ','ブランデー':'スピリッツ','バーボンウイスキー':'スピリッツ','ホワイトキュラソー':'リキュール','ライムジュース':'果汁・果物','レモンジュース':'果汁・果物','シュガーシロップ':'糖類・シロップ','トニックウォーター':'炭酸飲料','コーラ':'炭酸飲料','ソーダ':'炭酸飲料','ドライベルモット':'ワイン系酒類'};
export function parseIngredient(raw: string) {
 const normalized=raw.normalize('NFKC').trim();
 const match=normalized.match(/^(.*?)\s*(\d+(?:\.\d+)?(?:\s*\/\s*\d+)?\s*(?:ml|cl|oz|g|dash(?:es)?|tsp|滴|個|枚)|適量|少々)$/i);
 const name=(match?.[1]??normalized).trim();
 return {name:aliases[name]??name, amount:match?.[2]??''};
}
export type GraphNode={id:string; label:string; stage:number; recipeIds:string[]; base?:string};
export type GraphLink={source:string;target:string;value:number;recipeIds:string[];base:string};
export function buildGraph(input:Recipe[],limit=24){
 const unique=[...new Map(input.map(r=>[r.id,r])).values()];
 const displayed=unique.slice(0,limit);
 const nodes=new Map<string,GraphNode>(); const links=new Map<string,GraphLink>();
 for(const r of displayed){
  const ingredients=r.items?r.items.map(i=>i.key):r.ingredients.map(parseIngredient).map(i=>i.name);
  const baseName=r.items?r.baseIngredient:parseIngredient(r.baseIngredient).name;
  // 主ベース材料の一致だけを除外。他の酒類は残す。
  const other=[...new Set(ingredients.filter(i=>i!==baseName))].sort();
  const cats=[...new Set(other.map(i=>r.items?r.items.find(item=>item.key===i)?.category??'未分類':categories[i]??'未分類'))].sort();
  const labels=[r.base,cats.join(' ＋ ')||'副材料なし',other.map(i=>r.items?.find(item=>item.key===i)?.name??i).join(' ＋ ')||'副材料なし',r.name];
  const ids=[`0:${r.base}`,`1:${JSON.stringify(cats)}`,`2:${JSON.stringify(other)}`,`3:${r.id}`];
  ids.forEach((id,stage)=>{if(!nodes.has(id))nodes.set(id,{id,label:labels[stage],stage,recipeIds:[],base:stage===0?r.base:undefined});nodes.get(id)!.recipeIds.push(r.id)});
  for(let i=0;i<3;i++){const key=JSON.stringify([ids[i],ids[i+1],r.base]);if(!links.has(key))links.set(key,{source:ids[i],target:ids[i+1],value:0,recipeIds:[],base:r.base});const link=links.get(key)!;link.value++;link.recipeIds.push(r.id)}
 }
 return {nodes:[...nodes.values()],links:[...links.values()],displayed,total:unique.length};
}
