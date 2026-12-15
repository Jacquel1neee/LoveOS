const messages = {
  'zh-CN': { together: '我们的小世界', retry: '再试一次', statistics: '积分统计', filters: '筛选记录', shortcuts: '快捷入口', encouragement: ['辛苦啦 ♡', '谢谢你的用心', '给你一个抱抱'] },
  'zh-TW': { together: '我們的小世界', retry: '再試一次', statistics: '點數統計', filters: '篩選紀錄', shortcuts: '快捷入口', encouragement: ['辛苦啦 ♡', '謝謝你的用心', '給你一個抱抱'] },
  en: { together: 'Our little world', retry: 'Try again', statistics: 'Coin statistics', filters: 'Filter history', shortcuts: 'Quick links', encouragement: ['Thank you ♡', 'I appreciate your care', 'Sending you a hug'] },
  ms: { together: 'Dunia kecil kita', retry: 'Cuba lagi', statistics: 'Statistik syiling', filters: 'Tapis sejarah', shortcuts: 'Pautan pantas', encouragement: ['Terima kasih ♡', 'Saya hargai usaha awak', 'Pelukan untuk awak'] },
} as const

export function uxCopy(language?: string) {
  const locale = (language ?? 'zh-CN').toLowerCase()
  if (locale.startsWith('zh')) return /(?:tw|hk|hant|mo)/.test(locale) ? messages['zh-TW'] : messages['zh-CN']
  if (locale.startsWith('ms')) return messages.ms
  return locale.startsWith('en') ? messages.en : messages['zh-CN']
}
