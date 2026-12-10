import { describe, expect, it } from 'vitest'
import { rewardResources } from './rewards'

function leafKeys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === 'object' && child !== null
      ? leafKeys(child, path)
      : [path]
  })
}

describe('reward market translations', () => {
  it('provides the same translated UI keys in all supported languages', () => {
    const expected = leafKeys(rewardResources.en).sort()

    for (const [language, resources] of Object.entries(rewardResources)) {
      expect(leafKeys(resources).sort(), language).toEqual(expected)
    }
  })
})
