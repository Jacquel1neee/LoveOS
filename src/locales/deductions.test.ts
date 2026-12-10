import { describe, expect, it } from 'vitest'
import { deductionResources } from './deductions'

function leafKeys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === 'object' && child !== null
      ? leafKeys(child, path)
      : [path]
  })
}

describe('deduction translations', () => {
  it('provides the same translated keys in all supported languages', () => {
    const expected = leafKeys(deductionResources.en).sort()
    for (const [language, resources] of Object.entries(deductionResources)) {
      expect(leafKeys(resources).sort(), language).toEqual(expected)
    }
  })
})
