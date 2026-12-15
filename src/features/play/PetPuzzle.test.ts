import { describe, expect, it } from 'vitest'
import { adjacent, moveTile } from './petPuzzleLogic'
describe('pet sliding puzzle',()=>{it('cannot wrap rows',()=>{expect(adjacent(2,3)).toBe(false);expect(adjacent(1,4)).toBe(true)});it('moves only neighbors',()=>{const b=[1,2,3,4,5,6,0,7,8];expect(moveTile(b,2)).toBe(b);expect(moveTile(b,7)).toEqual([1,2,3,4,5,6,7,0,8]);expect(b[6]).toBe(0)});it('can solve starting board',()=>{expect(moveTile(moveTile([1,2,3,4,5,6,0,7,8],7),8)).toEqual([1,2,3,4,5,6,7,8,0])})})
