import {describe,expect,it} from 'vitest'
import {challengeResources} from './challenges'
function leafKeys(value:object,prefix=''):string[]{return Object.entries(value).flatMap(([key,child])=>{const path=prefix?`${prefix}.${key}`:key;return typeof child==='object'&&child!==null?leafKeys(child,path):[path]})}
describe('challenge translations',()=>{it('has equal keys in every language',()=>{const expected=leafKeys(challengeResources.en).sort();for(const[language,resources]of Object.entries(challengeResources))expect(leafKeys(resources).sort(),language).toEqual(expected)})})
