export type Rect={left:number;right:number;top:number;bottom:number};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(value,Math.max(min,max)));
export function floatingPanelPosition(anchor:Rect,viewport:{width:number;height:number},preferred={width:300,height:470}){
 const margin=8,gap=6,width=Math.min(preferred.width,Math.max(0,viewport.width-margin*2));
 const below=Math.max(0,viewport.height-anchor.bottom-gap-margin),above=Math.max(0,anchor.top-gap-margin);
 const down=preferred.height<=below||below>=above;
 const maxHeight=Math.min(preferred.height,down?below:above);
 return {width,maxHeight,left:clamp((anchor.left+anchor.right-width)/2,margin,viewport.width-width-margin),top:clamp(down?anchor.bottom+gap:anchor.top-gap-maxHeight,margin,viewport.height-maxHeight-margin)};
}
export function tooltipPosition(point:{x:number;y:number},size:{width:number;height:number},viewport:{width:number;height:number}){
 return {left:clamp(point.x+14,8,viewport.width-size.width-8),top:clamp(point.y+14,8,viewport.height-size.height-8)};
}
export function nextRibbonIndex(current:number,direction:1|-1,count:number){
 if(count<1)return -1;
 if(current<0||current>=count)return direction===1?0:count-1;
 return (current+direction+count)%count;
}
export function categoryHitBounds(category:{y0:number;y1:number}){
 const center=(category.y0+category.y1)/2;
 return {top:Math.min(category.y0-4,center-15),bottom:Math.max(category.y1+4,center+16)};
}
export function recipeListRange(count:number,scrollTop:number,height:number,rowHeight=88){
 const top=clamp(scrollTop,0,Math.max(0,count*rowHeight-height));
 return {start:Math.max(0,Math.floor(top/rowHeight)-4),end:Math.min(count,Math.ceil((top+height)/rowHeight)+4)};
}
