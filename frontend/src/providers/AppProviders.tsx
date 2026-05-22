import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { translate } from '../lib/i18n'
import type { Lang, TKey } from '../lib/i18n'

type Theme = 'light' | 'dark'

interface AppContextValue {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void

  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: TKey, vars?: Record<string, string | number>) => string
}

const AppContext = createContext<AppContextValue | null>(null)

const THEME_KEY = 'fg.theme'
const LANG_KEY = 'fg.lang'

function readTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  const stored = window.localStorage.getItem(THEME_KEY)
  if (stored === 'dark' || stored === 'light') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readLang(): Lang {
  if (typeof window === 'undefined') return 'en'
  const stored = window.localStorage.getItem(LANG_KEY)
  if (stored === 'en' || stored === 'id') return stored
  return 'en'
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readTheme())
  const [lang, setLangState] = useState<Lang>(() => readLang())

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    window.localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = lang
    window.localStorage.setItem(LANG_KEY, lang)
  }, [lang])

  const setTheme = useCallback((next: Theme) => setThemeState(next), [])
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    [],
  )
  const setLang = useCallback((next: Lang) => setLangState(next), [])

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      lang,
      setLang,
      t: (key, vars) => translate(lang, key, vars),
    }),
    [theme, lang, setTheme, toggleTheme, setLang],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProviders>')
  return ctx
}

export function useT() {
  return useApp().t
}
