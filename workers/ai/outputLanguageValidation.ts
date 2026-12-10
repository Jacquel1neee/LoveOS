import { franc } from 'franc-min'
import type { AiOutputLocale } from '../../src/features/ai/outputLanguage'

const userFacingFields = new Set([
  'neutral_summary', 'partner_a_perspective', 'partner_b_perspective',
  'possible_misunderstandings', 'partner_a_needs', 'partner_b_needs',
  'shared_needs', 'communication_suggestions', 'conversation_starters',
  'suggested_apology', 'title', 'description', 'reason',
  'shared_improvement_plan', 'follow_up_questions', 'safety_concerns', 'limitations',
])

function collectText(value: unknown, key = ''): string[] {
  if (typeof value === 'string') return userFacingFields.has(key) ? [value] : []
  if (Array.isArray(value)) return value.flatMap((entry) => collectText(entry, key))
  if (typeof value === 'object' && value !== null)
    return Object.entries(value).flatMap(([childKey, child]) => collectText(child, childKey))
  return []
}

function letterCount(value: string): number {
  return (value.match(/[\p{L}]/gu) ?? []).length
}

function usesChineseScript(text: string, locale: 'zh-CN' | 'zh-TW'): boolean {
  const cjk = (text.match(/[\u3400-\u9fff]/gu) ?? []).length
  const letters = letterCount(text)
  if (letters === 0 || cjk / letters < 0.45) return false
  const simplifiedOnly = (text.match(/[发这为还们么后]/gu) ?? []).length
  const traditionalOnly = (text.match(/[發這為還們麼後]/gu) ?? []).length
  return locale === 'zh-CN'
    ? traditionalOnly <= simplifiedOnly
    : simplifiedOnly <= traditionalOnly
}

const malayLanguages = new Set(['zlm', 'ind'])
const malayMarkers = new Set([
  'anda', 'awak', 'boleh', 'kerana', 'sedang', 'masih', 'belum', 'hendak', 'mahu',
  'perlu', 'pasangan', 'perasaan', 'keperluan', 'perbualan', 'berbincang', 'bincangkan',
  'memahami', 'menghormati', 'mendengar', 'bersama', 'saling', 'harapan', 'tenang',
  'berbeza', 'menyelesaikan', 'jangkaan', 'rancangan', 'bersetuju', 'didengar',
])
const englishMarkers = new Set([
  'a', 'about', 'agree', 'and', 'are', 'both', 'can', 'each', 'for', 'from', 'have',
  'in', 'is', 'it', 'need', 'of', 'our', 'should', 'that', 'the', 'their', 'them',
  'they', 'this', 'to', 'together', 'with', 'would', 'you',
])

function hasMalayMarker(text: string): boolean {
  return (text.toLocaleLowerCase().match(/[\p{L}]+/gu) ?? [])
    .some((token) => malayMarkers.has(token))
}

function hasEnglishMarker(text: string): boolean {
  return (text.toLocaleLowerCase().match(/[\p{L}]+/gu) ?? [])
    .some((token) => englishMarkers.has(token))
}

export function outputMatchesLocale(value: unknown, locale: AiOutputLocale): boolean {
  const texts = collectText(value).map((text) => text.trim()).filter(Boolean)
  if (texts.length === 0) return false
  if (texts.some((text) => /\bpartner_[ab]\b/iu.test(text))) return false

  if (locale === 'zh-CN' || locale === 'zh-TW')
    return texts.every((text) => usesChineseScript(text, locale))

  const aggregate = texts.join('\n')
  const expected = locale === 'en' ? 'eng' : 'zlm'
  if (franc(aggregate, { only: ['eng', 'zlm'] }) !== expected) return false
  const detected = franc(aggregate)
  if (locale === 'en') {
    if (!hasEnglishMarker(aggregate)) return false
    if (letterCount(aggregate) >= 80 && detected !== 'eng') return false
  } else if (!malayLanguages.has(detected) || !hasMalayMarker(aggregate)) return false

  // Check longer prose fields independently so a correct majority cannot hide
  // a long value written in the other supported Latin-script language.
  for (const text of texts) {
    const sentences = text.split(/(?<=[.!?。！？])\s+/u)
    for (const sentence of sentences) {
      if (letterCount(sentence) >= 36) {
        if (franc(sentence, { only: ['eng', 'zlm'] }) !== expected) return false
      }
    }
  }
  return true
}
