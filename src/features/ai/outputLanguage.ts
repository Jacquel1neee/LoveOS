export const aiOutputLocales = ['zh-CN', 'zh-TW', 'en', 'ms'] as const
export type AiOutputLocale = (typeof aiOutputLocales)[number]

export function resolveAiOutputLocale(locale: string): AiOutputLocale {
  const normalized = locale.replace('_', '-').toLowerCase()
  if (normalized === 'zh-tw' || normalized.startsWith('zh-hant')) return 'zh-TW'
  if (normalized.startsWith('zh')) return 'zh-CN'
  if (normalized === 'ms' || normalized.startsWith('ms-')) return 'ms'
  return 'en'
}

const localeInstructions: Record<AiOutputLocale, string> = {
  'zh-CN': 'Write every user-facing text value in Simplified Chinese (简体中文).',
  'zh-TW': 'Write every user-facing text value in Traditional Chinese (繁體中文).',
  en: 'Write every user-facing text value in English.',
  ms: 'Write every user-facing text value in Bahasa Melayu (Malay).',
}

export function aiOutputLanguageInstruction(locale: AiOutputLocale): string {
  return localeInstructions[locale]
}
