import type {Recipe} from './data';

export type MaterialRef={key:string;name:string};
export type MaterialOption=MaterialRef&{count:number};
export type MaterialAxisSettings={single:MaterialRef;pair:[MaterialRef,MaterialRef]};
export const defaultMaterialSettings:MaterialAxisSettings={single:{key:'lemon_juice',name:'レモンジュース'},pair:[{key:'lemon_juice',name:'レモンジュース'},{key:'raw:sugar syrup',name:'シュガーシロップ'}]};

/** One count per recipe and exact ingredient ID; optional listed ingredients count. */
export function materialCatalog(input:Recipe[]):MaterialOption[]{
 const result=new Map<string,MaterialOption>();
 for(const recipe of new Map(input.map(r=>[r.id,r])).values()){
  for(const item of new Map(recipe.items?.map(i=>[i.key,i])??[]).values()){
   const entry=result.get(item.key)??{key:item.key,name:item.name,count:0};entry.count++;result.set(item.key,entry);
  }
 }
 return [...result.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja')||a.key.localeCompare(b.key));
}
export function initialMaterialSettings(catalog:MaterialOption[]):MaterialAxisSettings{
 const first=catalog.find(m=>m.key===defaultMaterialSettings.pair[0].key)??catalog[0]??defaultMaterialSettings.pair[0];
 const second=catalog.find(m=>m.key===defaultMaterialSettings.pair[1].key&&m.key!==first.key)??catalog.find(m=>m.key!==first.key)??defaultMaterialSettings.pair[1];
 return {single:{key:first.key,name:first.name},pair:[{key:first.key,name:first.name},{key:second.key,name:second.name}]};
}
export function materialValue(recipe:Recipe,settings:MaterialAxisSettings,pair:boolean){
 const keys=new Set(recipe.items?.map(item=>item.key)??[]);
 if(!pair){const m=settings.single;if(!m.key||!m.name)throw new Error('比較する材料を選んでください');const present=keys.has(m.key);return {key:present?'yes':'no',label:present?'あり':'なし',description:`${m.name}：${present?'材料一覧にあり':'材料一覧になし'}`}}
 const [a,b]=settings.pair;
 if(!a.key||!b.key||!a.name||!b.name||a.key===b.key)throw new Error('材料AとBには異なる材料を選んでください');
 const mask=(keys.has(a.key)?2:0)+(keys.has(b.key)?1:0);
 const label=['どちらもなし','Bのみ','Aのみ','両方あり'][mask];
 return {key:String(mask),label,description:`A＝${a.name} / B＝${b.name}：${label}（材料一覧で比較）`};
}
