import { describe, expect, it } from 'vitest'
import { resolveAiOutputLocale } from './outputLanguage'
import { outputMatchesLocale } from '../../../workers/ai/outputLanguageValidation'

describe('AI output locale', () => {
  it.each([
    ['zh-CN', 'zh-CN'],
    ['zh-Hans-CN', 'zh-CN'],
    ['zh-TW', 'zh-TW'],
    ['zh-Hant', 'zh-TW'],
    ['ms', 'ms'],
    ['ms-MY', 'ms'],
    ['en', 'en'],
    ['en-GB', 'en'],
  ])('maps %s to supported locale %s', (input, expected) => {
    expect(resolveAiOutputLocale(input)).toBe(expected)
  })

  it('rejects English generated text for Chinese and Malay requests', () => {
    const english = { neutral_summary: 'The partners need to discuss their feelings and expectations.' }
    expect(outputMatchesLocale(english, 'zh-CN')).toBe(false)
    expect(outputMatchesLocale(english, 'zh-TW')).toBe(false)
    expect(outputMatchesLocale(english, 'ms')).toBe(false)
    expect(outputMatchesLocale({ neutral_summary: 'I understand' }, 'ms')).toBe(false)
  })

  it('distinguishes Simplified and Traditional Chinese output', () => {
    expect(outputMatchesLocale({ neutral_summary: '这是一段清晰的中文摘要。' }, 'zh-CN')).toBe(true)
    expect(outputMatchesLocale({ neutral_summary: '這是一段清晰的中文摘要。' }, 'zh-TW')).toBe(true)
    expect(outputMatchesLocale({ neutral_summary: '這是一段清晰的中文摘要。' }, 'zh-CN')).toBe(false)
    expect(outputMatchesLocale({ neutral_summary: '这是一段清晰的中文摘要。' }, 'zh-TW')).toBe(false)
  })

  it('accepts a Malay response and ignores fixed JSON keys', () => {
    expect(outputMatchesLocale({
      neutral_summary: 'Saya memahami perasaan anda dan keperluan pasangan.',
      communication_suggestions: ['Bincangkan perkara ini dengan tenang bersama pasangan.'],
    }, 'ms')).toBe(true)
  })

  it('accepts complete English and Malay results containing short phrases', () => {
    const english = {
      neutral_summary: 'A scheduling misunderstanding.',
      communication_suggestions: ['Stay calm.', 'Talk together.'],
      partner_a_needs: ['Time to think.'],
      repair_tasks: [{ title: 'Shared planning', description: 'Discuss plans together.', reason: 'Make expectations clear.' }],
    }
    const malay = {
      neutral_summary: 'Kedua-dua pasangan mempunyai jangkaan yang berbeza tentang rancangan tersebut. Mereka boleh mendengar dengan teliti dan bersetuju tentang cara yang tenang untuk meneruskan perbualan.',
      communication_suggestions: ['Bincangkan perkara ini dengan tenang bersama pasangan.', 'Dengar dengan teliti.'],
      partner_a_needs: ['Masa untuk berfikir.'],
      repair_tasks: [{ title: 'Rancang bersama', description: 'Bincangkan rancangan dengan tenang.', reason: 'Jelaskan harapan kedua-dua pihak.' }],
    }
    expect(outputMatchesLocale(english, 'en')).toBe(true)
    expect(outputMatchesLocale(malay, 'ms')).toBe(true)
  })

  it('rejects long mixed-language fields and foreign text for Latin locales', () => {
    expect(outputMatchesLocale({
      neutral_summary: 'Saya memahami keperluan pasangan dan mahu berbincang dengan tenang. Both partners need to discuss their feelings and expectations before choosing a shared plan.',
    }, 'ms')).toBe(false)
    expect(outputMatchesLocale({ neutral_summary: 'Bonjour, nous devons discuter ensemble de nos besoins et trouver une solution paisible.' }, 'en')).toBe(false)
  })

  it('rejects internal partner identifiers from user-facing prose', () => {
    expect(outputMatchesLocale({ neutral_summary: 'partner_a and partner_b should listen to each other.' }, 'en')).toBe(false)
  })
})
