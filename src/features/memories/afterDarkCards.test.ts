import { describe, expect, it } from 'vitest'
import { afterDarkCards, afterDarkLocales, availableCards } from './afterDarkCards'
describe('After Dark cards',()=>{
 it('only uses mutually chosen topics',()=>{expect(availableCards([], 'random', [])).toEqual([]);expect(availableCards(['affection'],'random',[]).every(c=>c.topic==='affection')).toBe(true)})
 it('filters by card kind',()=>{expect(availableCards(['affection'],'truth',[]).every(c=>c.kind==='truth')).toBe(true)})
 it('avoids repeated cards until pool exhausted',()=>{const pool=availableCards(['affection'],'dare',[]);expect(pool.length).toBeGreaterThan(1);expect(availableCards(['affection'],'dare',[pool[0].id]).map(c=>c.id)).not.toContain(pool[0].id);expect(availableCards(['affection'],'dare',pool.map(c=>c.id))).toEqual(pool)})
 it('keeps adult discussion separate and matched',()=>{const topics=['affection','conversation','date','boundaries'] as const;expect(availableCards(topics,'random',[])).toHaveLength(16);expect(availableCards(topics,'random',[],true)).toHaveLength(16);expect(availableCards([], 'random',[],true)).toEqual([]);expect(availableCards(['boundaries'],'random',[],true).every(c=>c.advanced&&c.topic==='boundaries')).toBe(true)})
 it('has unique ids and four complete translations',()=>{expect(new Set(afterDarkCards.map(c=>c.id)).size).toBe(afterDarkCards.length);for(const c of afterDarkCards)for(const locale of afterDarkLocales)expect(c.text[locale].length).toBeGreaterThan(0)})
})
