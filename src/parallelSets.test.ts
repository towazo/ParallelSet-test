import {test} from 'node:test';
import assert from 'node:assert/strict';
import {datasetFromSnapshot,type Recipe} from './data';
import snapshot from '../public/data/api-snapshot.json';
import {abvBand,buildParallelSets,dimensionOptions,endDimensionOptions,type MiddleDimension} from './parallelSets';
import {ParallelSetsEngine} from './parallelSetsEngine';
const dataset=datasetFromSnapshot(snapshot);
test('every axis and ribbon stage counts each input recipe once',()=>{
 for(const middle of [[],['method'],['pattern','glass'],['ingredients','abv'],dimensionOptions.map(d=>d.key)] as MiddleDimension[][]){
  const g=buildParallelSets([...dataset.recipes,dataset.recipes[0]],middle);
  assert.equal(g.recipes.length,dataset.recipes.length);
  assert.equal(g.axes[0].dimension,'base');assert.equal(g.axes.at(-1)!.dimension,'cocktail');
  for(const axis of g.axes){const ids=axis.categories.flatMap(c=>c.recipeIds);assert.equal(ids.length,g.recipes.length);assert.equal(new Set(ids).size,g.recipes.length);for(const c of axis.categories)assert.ok(Math.abs(c.y1-c.y0-c.recipeIds.length*g.scale)<1e-7)}
  for(let i=0;i<g.axes.length-1;i++){const ribbons=g.ribbons.filter(r=>r.stage===i);assert.equal(ribbons.reduce((n,r)=>n+r.recipeIds.length,0),g.recipes.length);for(const r of ribbons){assert.ok(Math.abs(r.sourceY1-r.sourceY0-r.recipeIds.length*g.scale)<1e-7);assert.ok(Math.abs(r.targetY1-r.targetY0-r.recipeIds.length*g.scale)<1e-7);assert.ok(!r.d.includes('NaN'))}}
 }
});

test('six middle axes can be reordered or removed without losing or inventing records',()=>{
 const rows=dataset.recipes.slice(0,120),all=dimensionOptions.map(d=>d.key);
 for(const middle of [all,[...all].reverse(),all.slice(1)]){
  const graph=buildParallelSets(rows,middle,760+middle.length*240);
  assert.deepEqual(graph.axes.map(a=>a.dimension),['base',...middle,'cocktail']);
  for(let i=1;i<graph.axes.length;i++)assert.ok(graph.axes[i].x-graph.axes[i-1].x>=240);
  for(const row of rows)for(let stage=0;stage<graph.axes.length-1;stage++)assert.equal(graph.ribbons.filter(r=>r.stage===stage&&r.recipeIds.includes(row.id)).length,1);
 }
});

test('worker engine reuses cached layouts and scopes without sending recipes back',()=>{
 const engine=new ParallelSetsEngine(dataset.recipes);
 const request={ids:dataset.recipes.slice(0,120).map(r=>r.id),middle:['method'] as MiddleDimension[],width:1000,height:590};
 const first=engine.build(request);assert.equal('recipes' in first,false);
 assert.equal(engine.build({...request,ids:[...request.ids]}),first);
 const full=engine.build({...request,middle:dimensionOptions.map(d=>d.key),width:2200});
 assert.equal(full.axes.length,8);
 const nested=engine.build({...request,ids:request.ids.slice(0,3)});
 assert.equal(nested.axes[0].categories.reduce((n,c)=>n+c.recipeIds.length,0),3);
 assert.equal(engine.build(request),first);
});
test('ribbons retain the whole preceding tuple, avoiding false switching at shared categories',()=>{
 const source=dataset.recipes[0];const rows:Recipe[]=[{...source,id:'a',base:'ジン',method:'shake',glass:'A'},{...source,id:'b',base:'ウォッカ',method:'shake',glass:'B'},{...source,id:'c',base:'ジン',method:'stir',glass:'B'}];
 const g=buildParallelSets(rows,['method','glass']);
 const shared=g.axes[1].categories.find(c=>c.label==='shake')!;assert.deepEqual(new Set(shared.recipeIds),new Set(['a','b']));
 const next=g.ribbons.filter(r=>r.stage===1&&r.prefix[1]===shared.key);
 assert.equal(next.length,2);assert.ok(next.every(r=>r.recipeIds.length===1));
 for(const r of rows)for(let i=0;i<3;i++)assert.equal(g.ribbons.filter(b=>b.stage===i&&b.recipeIds.includes(r.id)).length,1);
});
test('name aggregation is a partition and can be narrowed to individual cocktails',()=>{
 let rows=dataset.recipes;
 for(let depth=0;rows.length>18&&depth<10;depth++){const g=buildParallelSets(rows,[]);const categories=g.axes.at(-1)!.categories;assert.ok(categories.length<=12);const largest=[...categories].sort((a,b)=>b.recipeIds.length-a.recipeIds.length)[0];assert.ok(largest.recipeIds.length<rows.length);const ids=new Set(largest.recipeIds);rows=rows.filter(r=>ids.has(r.id))}
 assert.ok(rows.length<=18);const g=buildParallelSets(rows,[]);assert.ok(g.axes.at(-1)!.categories.every(c=>c.recipeIds.length===1));
});
test('selecting duplicate middle dimensions does not duplicate axes',()=>{
 const g=buildParallelSets(dataset.recipes.slice(0,12),['method','method']);assert.deepEqual(g.axes.map(a=>a.dimension),['base','method','cocktail']);
});
test('ABV boundaries and missing values are explicit',()=>{
 assert.equal(abvBand('0'),'0%');assert.equal(abvBand('9.9'),'0%超〜10%未満');assert.equal(abvBand('10'),'10〜20%未満');assert.equal(abvBand('20'),'20〜30%未満');assert.equal(abvBand('30'),'30%以上');for(const raw of ['', 'null','undefined','-1'])assert.equal(abvBand(raw),'度数不明');
});

test('each selectable final dimension preserves every recipe and actual path',()=>{
 const engine=new ParallelSetsEngine(dataset.recipes);
 for(const {key:endDimension} of endDimensionOptions){
  const graph=engine.build({ids:dataset.recipes.map(r=>r.id),middle:['pattern'],endDimension,width:1000,height:590});
  assert.deepEqual(graph.axes.map(a=>a.dimension),endDimension==='pattern'?['base','pattern']:['base','pattern',endDimension]);
  for(const axis of graph.axes){const ids=axis.categories.flatMap(c=>c.recipeIds);assert.equal(ids.length,dataset.recipes.length);assert.equal(new Set(ids).size,dataset.recipes.length)}
  for(let stage=0;stage<graph.axes.length-1;stage++){
   const ribbons=graph.ribbons.filter(r=>r.stage===stage);
   const ids=ribbons.flatMap(r=>r.recipeIds);assert.equal(ids.length,dataset.recipes.length);assert.equal(new Set(ids).size,dataset.recipes.length);
   for(const ribbon of ribbons){assert.ok(!ribbon.d.includes('NaN'));for(const id of ribbon.recipeIds)assert.ok(graph.axes[stage+1].categories.find(c=>c.key===ribbon.prefix[stage+1])!.recipeIds.includes(id))}
  }
 }
});

test('final-axis changes have separate cache entries and retain cocktail-name detail',()=>{
 const engine=new ParallelSetsEngine(dataset.recipes),request={ids:dataset.recipes.slice(0,12).map(r=>r.id),middle:['pattern'] as MiddleDimension[],width:1000,height:590};
 const method=engine.build({...request,endDimension:'method'}),glass=engine.build({...request,endDimension:'glass'});
 assert.deepEqual(method.axes.map(a=>a.dimension),['base','pattern','method']);
 assert.equal(glass.axes.at(-1)!.dimension,'glass');assert.notEqual(glass,method);
 assert.equal(engine.build({...request,endDimension:'method'}),method);
 const names=engine.build({...request,endDimension:'cocktail'}).axes.at(-1)!.categories;
 assert.equal(names.length,12);assert.ok(names.every(c=>!c.grouped&&c.recipeIds.length===1));
 assert.deepEqual(new Set(names.map(c=>c.label)),new Set(dataset.recipes.slice(0,12).map(r=>r.name)));
});

test('shared patterns remain stable when used as the final axis after narrowing',()=>{
 const engine=new ParallelSetsEngine(dataset.recipes),request={middle:[] as MiddleDimension[],endDimension:'pattern' as const,width:1000,height:590};
 const full=engine.build({...request,ids:dataset.recipes.map(r=>r.id)}),category=full.axes.at(-1)!.categories.find(c=>!c.grouped&&c.recipeIds.length>1)!;
 const id=category.recipeIds[0],nested=engine.build({...request,ids:[id]});
 assert.equal(nested.axes.at(-1)!.categories[0].label,category.label);
});
