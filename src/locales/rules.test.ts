import { describe, expect, it } from 'vitest'
import { ruleResources } from './rules'

function leafKeys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === 'object' && child !== null
      ? leafKeys(child, path)
      : [path]
  })
}

describe('love rule translations', () => {
  it('provides the same translated keys in all supported languages', () => {
    const expected = leafKeys(ruleResources.en).sort()
    for (const [language, resources] of Object.entries(ruleResources)) {
      expect(leafKeys(resources).sort(), language).toEqual(expected)
    }
  })
})
