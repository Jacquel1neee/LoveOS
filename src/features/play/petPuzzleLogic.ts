export function adjacent(a:number,b:number){return Math.abs(Math.floor(a/3)-Math.floor(b/3))+Math.abs(a%3-b%3)===1}
export function moveTile(board:number[],i:number){const blank=board.indexOf(0);if(!adjacent(blank,i))return board;const next=[...board];[next[blank],next[i]]=[next[i],next[blank]];return next}
