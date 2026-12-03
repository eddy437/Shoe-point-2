import { createContext } from 'react'

export type Language = 'en' | 'ur'

export type LanguageContextValue = {
  language: Language
  direction: 'ltr' | 'rtl'
  toggleLanguage: () => void
  t: (text: string) => string
}

export const LanguageContext = createContext<LanguageContextValue | null>(null)
