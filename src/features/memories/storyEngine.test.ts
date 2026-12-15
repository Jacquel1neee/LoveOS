import {describe,expect,it} from 'vitest'
import {storyDurations,MAX_SECONDS} from './storyEngine'
describe('story duration limits',()=>{
 it('supports mixed photos and trimmed videos',()=>expect(storyDurations([{kind:'image'},{kind:'video',duration:30},{kind:'video',duration:2}])).toEqual([4,6,2]))
 it('caps the timeline',()=>expect(storyDurations(Array.from({length:10},()=>({kind:'video' as const,duration:30}))).reduce((a,b)=>a+b,0)).toBeCloseTo(MAX_SECONDS))
 it('rejects missing or invalid inputs',()=>{expect(()=>storyDurations([])).toThrow();expect(()=>storyDurations([{kind:'video',duration:Infinity}])).toThrow();expect(()=>storyDurations(Array.from({length:11},()=>({kind:'image' as const})))).toThrow()})
})
