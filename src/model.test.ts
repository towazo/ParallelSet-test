import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, parseIngredient } from './model';
import { recipes, type Recipe } from './sample-data';
import { datasetFromSnapshot, adaptRecipe } from './data';
import snapshot from '../public/data/api-snapshot.json';
const savedDataset=datasetFromSnapshot(snapshot);
import {createComparisons,combinationKey} from './comparisons';
import {buildSequence} from './sequence';
import {buildOverview,buildNativeDetail} from './overview';
import {buildNested} from './nested';
import {inferPatterns,allIngredientKeys} from './patterns';
test('native API recipes are retained without guessing or removing base ingredients',()=>{
 assert.equal(savedDataset.recipes.length,snapshot.recipes.length);
 assert.equal(savedDataset.excluded,0);
 for(const r of savedDataset.recipes){assert.equal(r.baseIngredient,'');assert.equal(r.items!.length,snapshot.recipes.find(raw=>raw.slug===r.id)!.ingredients.length)}
});
test('every inferred material pattern is observed in its recipes across bases',()=>{
 const index=inferPatterns(savedDataset.recipes);assert.ok(index.pairCount>100);
 for(const r of savedDataset.recipes){const p=index.assignments.get(r.id)!;const ingredients=new Set(allIngredientKeys(r));assert.ok(p.keys.every(k=>ingredients.has(k)));if(p.keys.length){assert.ok(p.support>=3);assert.ok(p.bases.size>=2)}}
});
test('overview and nested aggregation retain every real recipe exactly once per stage',()=>{
 const overview=buildOverview(savedDataset.recipes);
 assert.equal(overview.displayed.length,savedDataset.recipes.length);
 const scopes=[overview,buildNested(savedDataset.recipes),buildNested(savedDataset.recipes.filter(r=>r.base==='ジン'))];
 for(const graph of scopes){
  for(let stage=0;stage<4;stage++)assert.equal(graph.nodes.filter(n=>n.stage===stage).reduce((sum,n)=>sum+n.recipeIds.length,0),graph.displayed.length);
  for(const r of graph.displayed){assert.equal(graph.links.filter(l=>l.recipeIds.includes(r.id)).length,3);assert.equal(graph.nodes.filter(n=>n.recipeIds.includes(r.id)).length,4)}
 }
 const shared=buildOverview(savedDataset.recipes,true);assert.equal(shared.displayed.length,overview.sharedCount);
});
test('nested material partitions shrink until individual recipes are reachable, without pages',()=>{
 let scope=savedDataset.recipes;
 for(let depth=0;scope.length>24&&depth<20;depth++){
  const graph=buildNested(scope);const children=graph.nodes.filter(n=>n.stage===3);
  assert.ok(children.length>1&&children.length<=10);
  const largest=children.sort((a,b)=>b.recipeIds.length-a.recipeIds.length)[0];
  assert.ok(largest.recipeIds.length<scope.length);
  const ids=new Set(largest.recipeIds);scope=scope.filter(r=>ids.has(r.id));
 }
 assert.ok(scope.length<=24);
 const repeated=Array.from({length:60},(_,i)=>({...savedDataset.recipes[0],id:`same-${i}`,name:`Cocktail ${i}`}));
 assert.ok(buildNested(repeated).nodes.filter(n=>n.stage===3).every(n=>n.recipeIds.length<repeated.length));
});
test('ordered graph uses only explicit steps, preserving per-recipe membership',()=>{
 const a={...savedDataset.recipes[0],id:'order-a',steps:['Add both ingredients.','Stir.','Serve.']};
 const b={...a,id:'order-b',steps:['Add ice.','Stir.']};
 const missing={...a,id:'no-steps',steps:[]};
 const g=buildSequence([a,b,a,missing]);
 assert.equal(g.displayed.length,2);assert.equal(g.lastStage,4);
 assert.equal(g.nodes.filter(n=>n.label==='Stir.').length,1);
 const same=g.nodes.find(n=>n.label==='Stir.')!;assert.deepEqual(same.recipeIds,['order-a','order-b']);
 for(const r of [a,b]){
  const links=g.links.filter(l=>l.recipeIds.includes(r.id));assert.equal(links.length,r.steps.length+1);
  const path=g.nodes.filter(n=>n.recipeIds.includes(r.id)).sort((x,y)=>x.stage-y.stage);
  assert.deepEqual(path.slice(1,-1).map(n=>n.label),r.steps);
  for(let i=0;i<path.length-1;i++)assert.ok(links.some(l=>l.source===path[i].id&&l.target===path[i+1].id));
 }
 assert.equal(g.nodes.filter(n=>n.recipeIds.includes('order-b')&&n.stage===3).length,0);
 assert.ok(!g.nodes.some(n=>n.recipeIds.includes('no-steps')));
});
test('bulk API data provides thousands of eligible recipes and real shared paths',()=>{
 assert.ok(savedDataset.recipes.length>1000);
 const comparison=createComparisons(savedDataset.recipes);
 assert.ok(comparison.matched>100);
 const g=buildNativeDetail(comparison.pages[0]);
 assert.ok(g.displayed.length<=24);
 assert.equal(g.links.reduce((sum,l)=>sum+l.value,0),g.displayed.length*3);
 for(const r of g.displayed){assert.equal(g.links.filter(l=>l.recipeIds.includes(r.id)).length,3);assert.ok(r.url?.startsWith('https://24cocktails.com/'));assert.equal(r.baseIngredient,'')}
});
test('comparison pages cover every shared recipe once, within readable limits',()=>{
 const result=createComparisons(savedDataset.recipes);
 const flat=result.pages.flat();
 assert.equal(flat.length,result.matched);
 assert.equal(new Set(flat.map(r=>r.id)).size,flat.length);
 assert.ok(result.pages.length>1);
 for(const page of result.pages){
  assert.ok(page.length<=24);
  const counts=new Map<string,number>();for(const r of page){const key=combinationKey(r);counts.set(key,(counts.get(key)??0)+1)}
  assert.ok(counts.size<=8);assert.ok([...counts.values()].every(n=>n>=2));
 }
});
test('large shared groups split without singleton pages or duplicated recipes',()=>{
 const source=savedDataset.recipes.find(r=>r.items!.length>=2)!;
 const input=Array.from({length:49},(_,i)=>({...source,id:`large-${i}`}));
 const result=createComparisons(input);
 assert.equal(result.matched,49);assert.equal(new Set(result.pages.flat().map(r=>r.id)).size,49);
 for(const page of result.pages)assert.ok(page.length>=2&&page.length<=24);
});
test('unknown API ingredient stays unclassified; secondary spirits survive',()=>{
 const raw=structuredClone(snapshot.recipes.find(r=>r.slug==='gimlet')!);
 raw.ingredients.push({key:'vodka',name:'Vodka',amount:'10 ml',optional:false});
 raw.ingredients.push({key:'unknown',name:'Unknown',amount:'1',optional:false});
 const adapted=adaptRecipe(raw,snapshot.ingredients);
 assert.equal(adapted.items!.find(i=>i.key==='unknown')?.category,'未分類');
 const g=buildGraph([adapted]);
 assert.ok(g.nodes.find(n=>n.stage===2)!.label.includes('ウォッカ'));
 assert.throws(()=>adaptRecipe({...raw,ingredients:raw.ingredients.filter(i=>i.key!=='gin')}),/主ベース/);
});
test('normalize names and separate quantities',()=>{assert.deepEqual(parseIngredient('ライム・ジュース １５ ml'),{name:'ライムジュース',amount:'15 ml'});assert.deepEqual(parseIngredient('未知の材料 適量'),{name:'未知の材料',amount:'適量'})});
test('each recipe contributes exactly one path; duplicate IDs do not count twice',()=>{const g=buildGraph([...recipes,recipes[0]]);assert.equal(g.total,18);for(const r of recipes){assert.equal(g.nodes.filter(n=>n.recipeIds.includes(r.id)).length,4);assert.equal(g.links.filter(l=>l.recipeIds.includes(r.id)).length,3)}for(let stage=0;stage<3;stage++)assert.equal(g.links.filter(l=>l.source.startsWith(`${stage}:`)).reduce((sum,l)=>sum+l.value,0),18)});
test('shared combinations ignore order and amount, retaining secondary alcohol',()=>{const g=buildGraph([recipes[4],{...recipes[5],ingredients:[...recipes[5].ingredients].reverse()}]);const concrete=g.nodes.filter(n=>n.stage===2);assert.equal(concrete.length,1);assert.match(concrete[0].label,/ホワイトキュラソー/);assert.equal(concrete[0].recipeIds.length,2);assert.ok(!concrete[0].label.includes('ブランデー'))});
test('selection membership never creates a path through another recipe',()=>{const g=buildGraph(recipes);const whiteLady=g.displayed.find(r=>r.name==='ホワイト・レディ')!;const selected=g.links.filter(l=>l.recipeIds.includes(whiteLady.id));assert.equal(selected.length,3);assert.ok(selected.every(l=>l.base==='ジン'));assert.ok(selected.every(l=>!l.recipeIds.includes('sample-5')))});
test('unknown ingredients remain unclassified, display limit is explicit',()=>{const r:Recipe={...recipes[0],ingredients:['ジン 45 ml','謎の素材 1 g']};const g=buildGraph([r,...recipes.slice(1)],1);assert.equal(g.total,18);assert.equal(g.displayed.length,1);assert.equal(g.nodes.find(n=>n.stage===1)?.label,'未分類')});

