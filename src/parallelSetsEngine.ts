import type {Recipe} from './data';
import {buildParallelSets,type EndDimension,type MiddleDimension} from './parallelSets';
import {inferPatterns,type PatternIndex} from './patterns';

export type ParallelGraph=Omit<ReturnType<typeof buildParallelSets>,'recipes'>;
export type GraphRequest={ids:string[];middle:MiddleDimension[];endDimension?:EndDimension;width:number;height:number};
/** The worker owns the data and a small LRU cache. Recipes never travel back with a graph. */
export class ParallelSetsEngine{
 private records:Map<string,Recipe>;
 private scopes=new Map<string,Recipe[]>();
 private graphs=new Map<string,ParallelGraph>();
 private patterns?:PatternIndex;
 constructor(recipes:Recipe[]){this.records=new Map(recipes.map(r=>[r.id,r]))}
 build(request:GraphRequest){
  const scopeKey=JSON.stringify(request.ids);
  const cacheKey=JSON.stringify([scopeKey,request.middle,request.endDimension??'cocktail',request.width,request.height]);
  const cached=this.graphs.get(cacheKey);
  if(cached){this.graphs.delete(cacheKey);this.graphs.set(cacheKey,cached);return cached}
  let recipes=this.scopes.get(scopeKey);
  if(!recipes){recipes=request.ids.flatMap(id=>{const r=this.records.get(id);return r?[r]:[]});this.scopes.set(scopeKey,recipes);if(this.scopes.size>8)this.scopes.delete(this.scopes.keys().next().value!)}
  if((request.middle.includes('pattern')||request.endDimension==='pattern')&&!this.patterns)this.patterns=inferPatterns([...this.records.values()]);
  const {recipes:_,...graph}=buildParallelSets(recipes,request.middle,request.width,request.height,this.patterns,request.endDimension);
  this.graphs.set(cacheKey,graph);
  if(this.graphs.size>4)this.graphs.delete(this.graphs.keys().next().value!);
  return graph;
 }
}
