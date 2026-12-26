import {path,scaleLinear} from 'd3';
import {normalizeAbv,type Recipe} from './data';
import {defaultMaterialSettings,materialValue,type MaterialAxisSettings} from './materialAxes';

export type MiddleDimension='ingredientPresence'|'ingredientPair'|'method'|'glass'|'abv'|'ingredientCount';
export type EndDimension=MiddleDimension|'cocktail';
export type Dimension=EndDimension|'base';
export const dimensionOptions:{key:MiddleDimension;label:string;note:string}[]=[
 {key:'ingredientPair',label:'材料の組み合わせ',note:'選んだ2材料の両方・Aのみ・Bのみ・どちらもなし'},
 {key:'ingredientPresence',label:'材料の有無',note:'選んだ1材料がレシピの材料一覧にあるかどうか'},
 {key:'method',label:'調製技法',note:'APIのmethod。表記は出典のまま'},
 {key:'glass',label:'グラス',note:'APIのglass。表記は出典のまま'},
 {key:'abv',label:'アルコール度数帯',note:'APIのabvを0・10・20・30%の境界で区切る'},
 {key:'ingredientCount',label:'材料数',note:'重複を除いた材料IDの数'},
];
export const endDimensionOptions:{key:EndDimension;label:string;note:string}[]=[...dimensionOptions,{key:'cocktail',label:'カクテル名',note:'個々のレシピ名。多い場合は名前順の範囲に集約'}];
export const dimensionLabel=(key:Dimension)=>key==='base'?'ベース酒':key==='cocktail'?'カクテル':dimensionOptions.find(d=>d.key===key)!.label;
export function abvBand(raw:string){const value=normalizeAbv(raw),n=value?Number(value):NaN;return !Number.isFinite(n)?'度数不明':n===0?'0%':n<10?'0%超〜10%未満':n<20?'10〜20%未満':n<30?'20〜30%未満':'30%以上'}
export type SetCategory={key:string;label:string;description:string;recipeIds:string[];valueCount:number;grouped:boolean;y0:number;y1:number};
export type SetAxis={dimension:Dimension;label:string;detail?:string;categories:SetCategory[];x:number};
export type SetRibbon={key:string;stage:number;prefix:string[];labels:string[];base:string;recipeIds:string[];sourceY0:number;sourceY1:number;targetY0:number;targetY1:number;d:string};
export function buildParallelSets(input:Recipe[],middle:MiddleDimension[],width=1240,height=590,materials:MaterialAxisSettings=defaultMaterialSettings,endDimension:EndDimension='cocktail'){
 const recipes=[...new Map(input.map(r=>[r.id,r])).values()];
 const dimensions:Dimension[]=['base',...[...new Set(middle)].filter(d=>d!==endDimension),endDimension];
 const values=(r:Recipe,dim:Dimension):{key:string;label:string;description?:string}=>{
  if(dim==='base')return {key:r.base,label:r.base};
  if(dim==='cocktail')return {key:r.id,label:r.name};
  if(dim==='ingredientPair'||dim==='ingredientPresence')return materialValue(r,materials,dim==='ingredientPair');
  if(dim==='ingredientCount'){const n=new Set(r.items?.map(i=>i.key)??[]).size;return {key:String(n),label:`${n} 材料`}}
  if(dim==='abv'){const label=abvBand(r.abv);return {key:label,label}}
  const label=r[dim]?.trim()||'未記載';return {key:label,label};
 };
 const valueMaps=new Map<Dimension,Map<string,{label:string;description?:string;ids:string[]}>>();
 for(const dim of dimensions){const map=new Map<string,{label:string;description?:string;ids:string[]}>();for(const r of recipes){const v=values(r,dim),entry=map.get(v.key)??{label:v.label,description:v.description,ids:[]};entry.ids.push(r.id);map.set(v.key,entry)}valueMaps.set(dim,map)}
 const mapped=new Map<Dimension,Map<string,string>>();
 const axes:SetAxis[]=dimensions.map((dimension,axisIndex)=>{
  const map=valueMaps.get(dimension)!;
  const raw=[...map.entries()].map(([key,v])=>({key,...v}));
  const categories:SetCategory[]=[];const mapping=new Map<string,string>();
  const add=(entries:typeof raw,grouped=false,number=0)=>{
   const key=JSON.stringify([dimension,grouped?`bucket:${number}`:`value:${entries[0]?.key??''}`]),ids=entries.flatMap(e=>e.ids);
   const first=entries[0]?.label??'',last=entries.at(-1)?.label??'';
   const label=!grouped?first:dimension==='cocktail'?`名前 ${short(first,9)} 〜 ${short(last,9)}`:`その他の${dimensionLabel(dimension)} ${number}（${entries.length}種類）`;
   categories.push({key,label,description:grouped?`${dimensionLabel(dimension)}の表示上の集約：${first} 〜 ${last}（${entries.length} 種類）`:entries[0]?.description??first,recipeIds:ids,valueCount:entries.length,grouped,y0:0,y1:0});
   for(const e of entries)mapping.set(e.key,key);
  };
  if(dimension==='base'||raw.length<=12||(dimension==='cocktail'&&raw.length<=18)){
   const order=['0%','0%超〜10%未満','10〜20%未満','20〜30%未満','30%以上','度数不明'];
   raw.sort((a,b)=>dimension==='abv'?order.indexOf(a.key)-order.indexOf(b.key):dimension==='ingredientCount'?Number(a.key)-Number(b.key):dimension==='ingredientPair'?Number(b.key)-Number(a.key):dimension==='ingredientPresence'?b.key.localeCompare(a.key):b.ids.length-a.ids.length||a.label.localeCompare(b.label,'ja'));
   raw.forEach(e=>add([e]));
  }else{
   const keep=dimension==='cocktail'?0:7;
   raw.sort((a,b)=>b.ids.length-a.ids.length||a.label.localeCompare(b.label,'ja'));
   raw.slice(0,keep).forEach(e=>add([e]));
   const rest=raw.slice(keep).sort((a,b)=>a.label.localeCompare(b.label,'ja')||a.key.localeCompare(b.key));
   const slots=12-keep,size=Math.ceil(rest.length/slots);
   for(let i=0;i<rest.length;i+=size)add(rest.slice(i,i+size),true,Math.floor(i/size)+1);
  }
  mapped.set(dimension,mapping);
  const detail=dimension==='ingredientPair'?`A: ${materials.pair[0].name} / B: ${materials.pair[1].name}`:dimension==='ingredientPresence'?`対象: ${materials.single.name}`:undefined;
  return {dimension,label:dimensionLabel(dimension),detail,categories,x:22+axisIndex*(width-240)/(dimensions.length-1)};
 });
 const maxCategories=Math.max(1,...axes.map(a=>a.categories.length));
 const gapSpace=(maxCategories-1)*(maxCategories>12?30:26);
 const valueHeight=Math.max(1,Math.min(height-48-gapSpace,Math.max(60,recipes.length*24)));
 const scale=scaleLinear().domain([0,recipes.length||1]).range([0,valueHeight]);
 const top=(height-valueHeight-gapSpace)/2;
 for(const axis of axes){const gap=axis.categories.length>1?gapSpace/(axis.categories.length-1):0;let y=axis.categories.length===1?(height-valueHeight)/2:top;for(const c of axis.categories){c.y0=y;c.y1=y+scale(c.recipeIds.length);y=c.y1+gap}}
 const ranks=axes.map(a=>new Map(a.categories.map((c,i)=>[c.key,i])));
 const tuples=new Map<string,{keys:string[];base:string;ids:string[];bounds:{y0:number;y1:number}[]}>();
 for(const r of recipes){const keys=dimensions.map(dim=>mapped.get(dim)!.get(values(r,dim).key)!);const id=JSON.stringify(keys);const tuple=tuples.get(id)??{keys,base:r.base,ids:[],bounds:[]};tuple.ids.push(r.id);tuples.set(id,tuple)}
 const ordered=[...tuples.values()].sort((a,b)=>{for(let i=0;i<dimensions.length;i++){const d=ranks[i].get(a.keys[i])!-ranks[i].get(b.keys[i])!;if(d)return d}return 0});
 const cursors=axes.map(a=>new Map(a.categories.map(c=>[c.key,c.y0])));
 for(const tuple of ordered)tuple.bounds=tuple.keys.map((key,i)=>{const y0=cursors[i].get(key)!;const y1=y0+scale(tuple.ids.length);cursors[i].set(key,y1);return {y0,y1}});
 const ribbons=new Map<string,SetRibbon>();
 const categoryNames=axes.map(a=>new Map(a.categories.map(c=>[c.key,a.detail?c.description:c.label])));
 for(const tuple of ordered)for(let i=0;i<dimensions.length-1;i++){
  const prefix=tuple.keys.slice(0,i+2),key=JSON.stringify([i,prefix]);
  const existing=ribbons.get(key),from=tuple.bounds[i],to=tuple.bounds[i+1];
  if(existing){existing.recipeIds.push(...tuple.ids);existing.sourceY1=from.y1;existing.targetY1=to.y1}
  else ribbons.set(key,{key,stage:i,prefix,labels:prefix.map((k,j)=>categoryNames[j].get(k)!),base:tuple.base,recipeIds:[...tuple.ids],sourceY0:from.y0,sourceY1:from.y1,targetY0:to.y0,targetY1:to.y1,d:''});
 }
 for(const ribbon of ribbons.values()){
  const x0=axes[ribbon.stage].x+7,x1=axes[ribbon.stage+1].x,m=(x0+x1)/2,p=path();
  p.moveTo(x0,ribbon.sourceY0);p.bezierCurveTo(m,ribbon.sourceY0,m,ribbon.targetY0,x1,ribbon.targetY0);p.lineTo(x1,ribbon.targetY1);p.bezierCurveTo(m,ribbon.targetY1,m,ribbon.sourceY1,x0,ribbon.sourceY1);p.closePath();ribbon.d=p.toString();
 }
 return {axes,ribbons:[...ribbons.values()],recipes,width,height,scale:scale(1)};
}
export function short(value:string,max=18){const chars=Array.from(value);let units=0,result='';for(const ch of chars){units+=/^[\x00-\x7f]$/.test(ch)?.55:1;if(units>max)return result+'…';result+=ch}return result}
