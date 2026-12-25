import type {Recipe} from './data';
export type Pattern={key:string;keys:string[];label:string;support:number;bases:Set<string>};
export type PatternIndex={assignments:Map<string,Pattern>;ranked:{pattern:Pattern;count:number}[];pairCount:number;patternCount:number};
const cache=new WeakMap<Recipe[],PatternIndex>();
export function allIngredientKeys(r:Recipe){return [...new Set(r.items!.map(i=>i.key))].sort()}
export function allIngredientLabel(r:Recipe){return r.items!.map(i=>i.name).filter((name,i,all)=>all.indexOf(name)===i).join(' ＋ ')}
/** Infer recurring one/two-ingredient sets from observed recipes, never categories. */
export function inferPatterns(input:Recipe[]):PatternIndex{
 const existing=cache.get(input);if(existing)return existing;
 const recipes=[...new Map(input.map(r=>[r.id,r])).values()];
 const names=new Map(recipes.flatMap(r=>r.items!.map(i=>[i.key,i.name] as const)));
 const singles=new Map<string,Pattern>(),pairs=new Map<string,Pattern>();
 const keyed=recipes.map(r=>({r,keys:allIngredientKeys(r)}));
 const add=(map:Map<string,Pattern>,keys:string[],r:Recipe)=>{const key=JSON.stringify(keys);let p=map.get(key);if(!p){p={key,keys,label:keys.map(k=>names.get(k)??k).join(' ＋ '),support:0,bases:new Set()};map.set(key,p)}p.support++;p.bases.add(r.base)};
 for(const {r,keys} of keyed){for(let i=0;i<keys.length;i++){add(singles,[keys[i]],r);for(let j=i+1;j<keys.length;j++)add(pairs,[keys[i],keys[j]],r)}}
 const eligible=(p:Pattern|undefined):p is Pattern=>!!p&&p.support>=3&&p.bases.size>=2;
 const better=(a:Pattern,b:Pattern)=>a.bases.size>b.bases.size||(a.bases.size===b.bases.size&&(a.support>b.support||(a.support===b.support&&a.key<b.key)));
 const none:Pattern={key:'none',keys:[],label:'共通パターン未抽出',support:0,bases:new Set()};
 const assignments=new Map<string,Pattern>();
 for(const {r,keys} of keyed){let best:Pattern|undefined;
  for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){const p=pairs.get(JSON.stringify([keys[i],keys[j]]));if(eligible(p)&&(!best||better(p,best)))best=p}
  if(!best)for(const key of keys){const p=singles.get(JSON.stringify([key]));if(eligible(p)&&(!best||better(p,best)))best=p}
  assignments.set(r.id,best??none);
 }
 const counts=new Map<string,{pattern:Pattern;count:number}>();
 for(const p of assignments.values()){const entry=counts.get(p.key)??{pattern:p,count:0};entry.count++;counts.set(p.key,entry)}
 const result={assignments,ranked:[...counts.values()].sort((a,b)=>b.count-a.count||a.pattern.key.localeCompare(b.pattern.key)),pairCount:[...assignments.values()].filter(p=>p.keys.length===2).length,patternCount:[...counts.values()].filter(p=>p.pattern.keys.length>0).length};
 cache.set(input,result);return result;
}
