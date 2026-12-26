/** Move an axis to a final index; intervening axes retain their relative order. */
export function reorderAxes<T>(items:T[],from:number,to:number):T[]{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=items.length||to>=items.length||from===to)return items;
 const next=[...items],item=next.splice(from,1)[0];next.splice(to,0,item);return next;
}
export function axisDropIndex(positions:number[],x:number){
 if(!positions.length)return -1;
 let best=0;for(let i=1;i<positions.length;i++)if(Math.abs(positions[i]-x)<Math.abs(positions[best]-x))best=i;
 return best;
}
export function dragScrollDelta(x:number,left:number,right:number){
 const edge=Math.min(40,(right-left)/3),speed=18;
 if(x<left+edge)return -Math.min(speed,Math.max(0,(left+edge-x)/edge*speed));
 if(x>right-edge)return Math.min(speed,Math.max(0,(x-right+edge)/edge*speed));
 return 0;
}
