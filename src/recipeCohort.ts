import type {ParallelGraph} from './parallelSetsEngine';
import type {Recipe} from './data';

const nameOrder=new Intl.Collator('ja');
/** Prepare on scope changes, not while the popup is opening. */
export function prepareRecipeList(recipes:Recipe[]){
 return [...new Map(recipes.map(recipe=>[recipe.id,recipe])).values()].sort((a,b)=>nameOrder.compare(a.name,b.name)||(a.id<b.id?-1:a.id>b.id?1:0));
}

/** A visual bucket is not proof that its original values are identical. */
export function isUniformCohort(graph:Pick<ParallelGraph,'axes'>){
 const first=graph.axes[0]?.categories[0];if(!first?.recipeIds.length)return false;
 const members=new Set(first.recipeIds);
 return graph.axes.every(axis=>{
  if(axis.categories.length!==1)return false;
  const category=axis.categories[0];
  return !category.grouped&&category.valueCount===1&&category.recipeIds.length===members.size&&new Set(category.recipeIds).size===members.size&&category.recipeIds.every(id=>members.has(id));
 });
}
