import { describe, expect, it } from 'vitest'
import { giftResources } from './gifts'

function leafKeys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === 'object' && child !== null
      ? leafKeys(child, path)
      : [path]
  })
}

describe('gift translations', () => {
  it('provides the same translated keys in all supported languages', () => {
    const expected = leafKeys(giftResources.en).sort()
    for (const [language, resources] of Object.entries(giftResources)) {
      expect(leafKeys(resources).sort(), language).toEqual(expected)
    }
  })
})
