import {test} from 'node:test';
import assert from 'node:assert/strict';
import snapshot from '../public/data/api-snapshot.json';
import {adaptNativeRecipe,datasetFromSnapshot,formatAbv,loadDataset,normalizeAbv,type ApiRecipe} from './data';
import {abvBand,buildParallelSets,dimensionOptions,type MiddleDimension} from './parallelSets';
import {ParallelSetsEngine} from './parallelSetsEngine';
import {loadSequenceRecipe} from './sequence';
import {categoryHitBounds,floatingPanelPosition,nextRibbonIndex,recipeListRange,tooltipPosition} from './uiGeometry';
const dataset=datasetFromSnapshot(snapshot);

test('large recipe lists keep a bounded window and make the entire list reachable',()=>{
 const count=7154,height=400,seen=new Set<number>();
 for(let top=0;top<count*88;top+=352){const range=recipeListRange(count,top,height);assert.ok(range.start>=0&&range.end<=count);assert.ok(range.end-range.start<=14);for(let i=range.start;i<range.end;i++)seen.add(i)}
 assert.equal(seen.size,count);
 assert.deepEqual(recipeListRange(0,0,height),{start:0,end:0});
 assert.equal(recipeListRange(count,-100,height).start,0);
 assert.equal(recipeListRange(count,10000000,height).end,count);
});

test('floating menus stay within desktop and mobile viewports at each screen edge',()=>{
 for(const viewport of [{width:304,height:515},{width:375,height:667},{width:1280,height:720},{width:220,height:240}]){
  for(const left of [0,viewport.width-40])for(const top of [12,viewport.height/2,viewport.height-35]){
   const p=floatingPanelPosition({left,right:left+40,top,bottom:top+30},viewport);
   assert.ok(p.left>=8&&p.top>=8);
   assert.ok(p.left+p.width<=viewport.width-8+1e-8);
   assert.ok(p.top+p.maxHeight<=viewport.height-8+1e-8);
   assert.ok(p.maxHeight>0);
  }
 }
 const p=floatingPanelPosition({left:120,right:160,top:600,bottom:630},{width:800,height:700});
 assert.ok(p.top+p.maxHeight<600,'near the bottom, the menu opens above its trigger');
});
test('tooltip placement uses actual dimensions so counts remain inside the screen',()=>{
 for(const point of [{x:0,y:0},{x:303,y:514},{x:-100,y:900}]){
  const p=tooltipPosition(point,{width:288,height:235},{width:304,height:515});
  assert.ok(p.left>=8&&p.left+288<=296);assert.ok(p.top>=8&&p.top+235<=507);
 }
});
test('keyboard ribbon navigation starts at both ends and handles an empty graph',()=>{
 assert.equal(nextRibbonIndex(-1,-1,10),9);assert.equal(nextRibbonIndex(-1,1,10),0);
 assert.equal(nextRibbonIndex(0,-1,10),9);assert.equal(nextRibbonIndex(9,1,10),0);
 assert.equal(nextRibbonIndex(3,1,0),-1);assert.equal(nextRibbonIndex(100,-1,3),2);
});
test('eighteen individual cocktail labels have disjoint clickable regions',()=>{
 const graph=buildParallelSets(dataset.recipes.slice(0,18),[]),categories=graph.axes.at(-1)!.categories;
 assert.equal(categories.length,18);const bounds=categories.map(categoryHitBounds);
 for(let i=1;i<bounds.length;i++)assert.ok(bounds[i-1].bottom<=bounds[i].top,`labels ${i-1} and ${i} overlap`);
 assert.ok(bounds[0].top>=0&&bounds.at(-1)!.bottom<=graph.height);
});
test('selected material states remain stable when drilling down to a single base',()=>{
 const engine=new ParallelSetsEngine(dataset.recipes),middle:MiddleDimension[]=['ingredientPair','method'];
 const root=engine.build({ids:dataset.recipes.map(r=>r.id),middle,width:1240,height:590});
 const pattern=root.axes[1].categories.find(c=>!c.grouped&&c.recipeIds.length>1)!;
 const membership=new Set(pattern.recipeIds),base=dataset.recipes.find(r=>membership.has(r.id))!.base;
 const ids=dataset.recipes.filter(r=>membership.has(r.id)&&r.base===base).map(r=>r.id);assert.ok(ids.length>1);
 const nested=engine.build({ids,middle,width:1240,height:590});assert.equal(nested.axes[1].categories.length,1);
 assert.equal(nested.axes[1].categories[0].key,pattern.key);assert.equal(nested.axes[1].categories[0].label,pattern.label);
 assert.deepEqual(new Set(nested.axes[1].categories[0].recipeIds),new Set(ids));
});
test('all 64 combinations of optional axes conserve membership at every stage',()=>{
 const rows=dataset.recipes.slice(0,80);
 for(let mask=0;mask<64;mask++){
  const middle=dimensionOptions.filter((_,i)=>mask&(1<<i)).map(d=>d.key),g=buildParallelSets(rows,middle,760+middle.length*240);
  assert.deepEqual(g.axes.map(a=>a.dimension),['base',...middle,'cocktail']);
  for(let stage=0;stage<g.axes.length-1;stage++){
   const ids=g.ribbons.filter(r=>r.stage===stage).flatMap(r=>r.recipeIds);
   assert.equal(ids.length,rows.length);assert.equal(new Set(ids).size,rows.length);
  }
  for(const r of g.ribbons)for(const id of r.recipeIds)for(let i=0;i<r.prefix.length;i++)assert.ok(g.axes[i].categories.find(c=>c.key===r.prefix[i])!.recipeIds.includes(id));
 }
});
test('missing optional API fields do not crash aggregation or become zero ABV',()=>{
 const raw={...snapshot.recipes[0],slug:'audit-missing',base:null,method:42,glass:null,abv:null,garnish:null} as unknown as ApiRecipe;
 const row=adaptNativeRecipe(raw);assert.equal(row.base,'未記載');assert.equal(row.method,'');assert.equal(row.glass,'');assert.equal(row.abv,'');
 assert.equal(abvBand(row.abv),'度数不明');assert.equal(formatAbv(row.abv),'不明');
 assert.doesNotThrow(()=>buildParallelSets([row],dimensionOptions.map(d=>d.key)));
 for(const value of [null,undefined,'',false,-1,101,Infinity,'NaN'])assert.equal(normalizeAbv(value),'');
 assert.equal(formatAbv(0),'0%');assert.equal(formatAbv('12.5'),'12.5%');
 assert.throws(()=>adaptNativeRecipe({...snapshot.recipes[0],name:123} as unknown as ApiRecipe),/形式/);
});
test('failed or empty initial datasets can be retried instead of caching rejection',async t=>{
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{
  calls++;if(calls===1)throw new TypeError('offline');
  return new Response(JSON.stringify({...snapshot,recipes:calls===2?[]:[snapshot.recipes[0]]}));
 });
 await assert.rejects(loadDataset(),/offline/);await assert.rejects(loadDataset(),/表示できるレシピ/);
 const data=await loadDataset();assert.equal(data.recipes.length,1);assert.equal(calls,3);
 assert.equal(await loadDataset(),data);assert.equal(calls,3);
});
test('detail requests share in-flight work, retry failures, and cache verified success',async t=>{
 const raw=snapshot.recipes[0],recipe={...adaptNativeRecipe(raw),id:'audit-detail-retry'};let calls=0;
 t.mock.method(globalThis,'fetch',async()=>{
  calls++;if(calls===1)throw new TypeError('offline');
  return new Response(JSON.stringify({...raw,slug:recipe.id,steps:['確認した手順']}));
 });
 const [a,b]=await Promise.all([loadSequenceRecipe(recipe),loadSequenceRecipe(recipe)]);
 assert.equal(a,recipe);assert.equal(b,recipe);assert.equal(calls,1);
 const verified=await loadSequenceRecipe(recipe);assert.equal(verified.stepSource,'api');assert.deepEqual(verified.steps,['確認した手順']);
 assert.equal(await loadSequenceRecipe(recipe),verified);assert.equal(calls,2);
});
test('mismatched API ingredients never replace a saved recipe',async t=>{
 const raw=snapshot.recipes[0],recipe={...adaptNativeRecipe(raw),id:'audit-detail-mismatch'};
 t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({...raw,slug:recipe.id,steps:['別の手順'],ingredients:raw.ingredients.map((item,i)=>i===0?{...item,key:'different',name:'異なる材料'}:item)})));
 assert.equal(await loadSequenceRecipe(recipe),recipe);
});
