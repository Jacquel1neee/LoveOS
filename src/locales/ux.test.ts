import { describe, expect, it } from 'vitest'
import { uxCopy } from './ux'

describe('V0.2 interface copy', () => {
  it('keeps both Chinese scripts and regional variants distinct', () => {
    expect(uxCopy('zh-CN').together).toBe('我们的小世界')
    expect(uxCopy('zh-Hant-HK').together).toBe('我們的小世界')
  })
  it('supports English, Malay and the default locale', () => {
    expect(uxCopy('en-MY').retry).toBe('Try again')
    expect(uxCopy('ms-MY').retry).toBe('Cuba lagi')
    expect(uxCopy().encouragement).toHaveLength(3)
  })
})
