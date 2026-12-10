import {describe,expect,it}from 'vitest'
import {repairCenterResources}from './repairCenter'
function leafKeys(value:object,prefix=''):string[]{return Object.entries(value).flatMap(([key,child])=>{const path=prefix?`${prefix}.${key}`:key;return typeof child==='object'&&child!==null?leafKeys(child,path):[path]})}
describe('repair center translations',()=>{it('matches four-language keys',()=>{const expected=leafKeys(repairCenterResources.en).sort();for(const[language,resources]of Object.entries(repairCenterResources))expect(leafKeys(resources).sort(),language).toEqual(expected)})})
