import { describe, expect, it } from 'vitest'
import { nextStar } from './petStarGame'
import type { StarGame } from './petStarGame'
const initial:StarGame={caught:0,misses:0,target:4,started:100,elapsed:null}
describe('local pet star game',()=>{
 it('records misses without changing the target or score',()=>{expect(nextStar(initial,2,5,200)).toEqual({...initial,misses:1})})
 it('moves the star to a different valid cell',()=>{for(let r=0;r<8;r++){const g=nextStar(initial,4,r,200);expect(g.caught).toBe(1);expect(g.target).not.toBe(4);expect(g.target).toBeGreaterThanOrEqual(0);expect(g.target).toBeLessThan(9)}})
 it('finishes after exactly twelve hits and records elapsed time',()=>{let g=initial;for(let i=0;i<12;i++)g=nextStar(g,g.target,0,200+i*100);expect(g.caught).toBe(12);expect(g.elapsed).toBe(1200);expect(nextStar(g,g.target,0,2000)).toBe(g)})
 it('ignores invalid cells',()=>{expect(nextStar(initial,-1,0,200)).toBe(initial);expect(nextStar(initial,9,0,200)).toBe(initial)})
})
