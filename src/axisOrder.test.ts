import {test} from 'node:test';
import assert from 'node:assert/strict';
import {axisDropIndex,dragScrollDelta,reorderAxes} from './axisOrder';
import {dimensionOptions} from './parallelSets';
import {ParallelSetsEngine} from './parallelSetsEngine';
import {datasetFromSnapshot} from './data';
import snapshot from '../public/data/api-snapshot.json';

test('dragging moves the axis into place and preserves the order of other axes',()=>{
 const axes=['ingredientPair','method','glass','abv'];
 assert.deepEqual(reorderAxes(axes,0,3),['method','glass','abv','ingredientPair']);
 assert.deepEqual(reorderAxes(axes,3,0),['abv','ingredientPair','method','glass']);
 assert.deepEqual(reorderAxes(axes,1,2),['ingredientPair','glass','method','abv']);
 assert.deepEqual(axes,['ingredientPair','method','glass','abv']);
});
test('invalid drops and stationary clicks do not change the axis list',()=>{
 const axes=['method','glass'];
 for(const [from,to] of [[-1,0],[0,-1],[2,0],[0,2],[0,.5],[0,0]])assert.equal(reorderAxes(axes,from,to),axes);
 assert.deepEqual(reorderAxes([],0,0),[]);
});
test('drop targeting follows the closest movable axis and clamps at fixed ends',()=>{
 const positions=[300,600,900];
 assert.equal(axisDropIndex(positions,-500),0);assert.equal(axisDropIndex(positions,3000),2);
 assert.equal(axisDropIndex(positions,449),0);assert.equal(axisDropIndex(positions,451),1);
 assert.equal(axisDropIndex(positions,751),2);assert.equal(axisDropIndex([],0),-1);
});
test('automatic horizontal scrolling happens only near chart edges',()=>{
 assert.equal(dragScrollDelta(200,0,400),0);
 assert.ok(dragScrollDelta(10,0,400)<0);assert.ok(dragScrollDelta(390,0,400)>0);
 assert.equal(dragScrollDelta(-100,0,400),-18);assert.equal(dragScrollDelta(500,0,400),18);
});
test('every drag destination preserves all recipes and both fixed endpoints',()=>{
 const rows=datasetFromSnapshot(snapshot).recipes.slice(0,100),engine=new ParallelSetsEngine(rows),axes=dimensionOptions.map(d=>d.key);
 for(let from=0;from<axes.length;from++)for(let to=0;to<axes.length;to++){
  const middle=reorderAxes(axes,from,to),graph=engine.build({ids:rows.map(r=>r.id),middle,width:2200,height:590});
  assert.deepEqual(graph.axes.map(a=>a.dimension),['base',...middle,'cocktail']);
  for(const axis of graph.axes){const ids=axis.categories.flatMap(c=>c.recipeIds);assert.equal(ids.length,rows.length);assert.equal(new Set(ids).size,rows.length)}
  for(let stage=0;stage<graph.axes.length-1;stage++)assert.equal(graph.ribbons.filter(r=>r.stage===stage).reduce((n,r)=>n+r.recipeIds.length,0),rows.length);
 }
});
