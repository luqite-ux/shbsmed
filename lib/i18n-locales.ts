import staticCopy from './i18n-static-copy.json'

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  zh: '中文',
  ru: 'Русский',
  id: 'Bahasa Indonesia',
  ko: '한국어',
  vi: 'Tiếng Việt',
  es: 'Español',
  pt: 'Português',
  fr: 'Français',
}

export function normalizeLocale(locale: string | null | undefined): string {
  if (!locale) return 'en'
  const lower = locale.toLowerCase()
  if (lower.startsWith('zh')) return 'zh'
  return lower.split('-')[0]
}

export function getLanguageDisplayName(code: string): string {
  const norm = normalizeLocale(code)
  return LANGUAGE_LABELS[code] || LANGUAGE_LABELS[norm] || code.toUpperCase()
}

const copyMap = staticCopy as Record<string, Record<string, string>>

export function translateStatic(locale: string, enText: string, zhText?: string): string {
  const norm = normalizeLocale(locale)
  if (norm === 'en') return enText
  if (norm === 'zh') return zhText ?? enText
  const dict = copyMap[norm]
  if (!dict) return enText
  return dict[enText] ?? dict[enText.trim()] ?? enText
}
