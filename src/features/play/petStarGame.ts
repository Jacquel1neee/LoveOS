export type StarGame = {caught:number;misses:number;target:number;started:number;elapsed:number|null}
export function nextStar(g:StarGame,cell:number,random:number,now:number):StarGame {
 if(g.elapsed!==null||cell<0||cell>8||!Number.isInteger(cell))return g
 if(cell!==g.target)return {...g,misses:g.misses+1}
 const caught=g.caught+1
 return {...g,caught,target:(g.target+1+Math.max(0,Math.min(7,Math.floor(random))))%9,elapsed:caught===12?Math.max(0,now-g.started):null}
}
