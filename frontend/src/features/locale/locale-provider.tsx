import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { english } from './english'

type Locale = 'en' | 'zh'
type LocaleContextValue = {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (text: string, values?: Record<string, string | number>) => string
}
const LocaleContext = createContext<LocaleContextValue | null>(null)
const key = 'riskcase:locale'

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() =>
    localStorage.getItem(key) === 'zh' ? 'zh' : 'en'
  )
  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    localStorage.setItem(key, locale)
  }, [locale])

  function t(text: string, values?: Record<string, string | number>) {
    const translated = locale === 'en' ? (english[text] ?? text) : text
    return translated.replace(/\{(\w+)\}/g, (part, key: string) =>
      String(values?.[key] ?? part)
    )
  }

  return (
    <LocaleContext value={{ locale, setLocale, t }}>{children}</LocaleContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLocale() {
  const locale = useContext(LocaleContext)
  if (!locale) throw new Error('Missing LocaleProvider')
  return locale
}
