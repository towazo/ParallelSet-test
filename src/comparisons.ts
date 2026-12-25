import type { Recipe } from './data';
export function combinationKey(r:Recipe){return JSON.stringify([...new Set(r.items!.filter(i=>i.key!==r.baseIngredient).map(i=>i.key))].sort())}
export function createComparisons(input:Recipe[],pageSize=24){
 const unique=[...new Map(input.map(r=>[r.id,r])).values()];
 const groups=new Map<string,Recipe[]>();
 for(const r of unique){if(!r.items)continue;const key=combinationKey(r);if(key==='[]')continue;const group=groups.get(key)??[];group.push(r);groups.set(key,group)}
 const shared=[...groups.entries()].filter(([,rs])=>rs.length>=2).sort((a,b)=>{
  const diversity=(rs:Recipe[])=>new Set(rs.map(r=>r.base)).size;
  return diversity(b[1])-diversity(a[1])||b[1].length-a[1].length||a[0].localeCompare(b[0]);
 });
 // 同一ベースが先頭を独占しないよう、ベースごとの列を交互に取り出す。
 const queues=shared.map(([,rs])=>{
  const bases=new Map<string,Recipe[]>();
  for(const r of [...rs].sort((a,b)=>a.id.localeCompare(b.id))){const list=bases.get(r.base)??[];list.push(r);bases.set(r.base,list)}
  const ordered:Recipe[]=[];while([...bases.values()].some(a=>a.length))for(const list of bases.values()){const r=list.shift();if(r)ordered.push(r)}
  const size=Math.ceil(ordered.length/Math.ceil(ordered.length/Math.min(8,pageSize)));
  const chunks:Recipe[][]=[];for(let i=0;i<ordered.length;i+=size)chunks.push(ordered.slice(i,i+size));
  return chunks;
 });
 const chunks:Recipe[][]=[];
 while(queues.some(q=>q.length))for(const q of queues){const chunk=q.shift();if(chunk)chunks.push(chunk)}
 const pages:Recipe[][]=[];let page:Recipe[]=[];let count=0;
 for(const chunk of chunks){if(page.length&& (page.length+chunk.length>pageSize||count===8)){pages.push(page);page=[];count=0}page.push(...chunk);count++}if(page.length)pages.push(page);
 return {pages,groups:shared.map(([,rs])=>rs),groupCount:shared.length,matched:shared.reduce((sum,[,rs])=>sum+rs.length,0),eligible:unique.length};
}
