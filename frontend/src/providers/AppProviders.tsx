import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { translate } from '../lib/i18n'
import type { Lang, TKey } from '../lib/i18n'

export type Theme = 'system' | 'light' | 'dark'
type ResolvedTheme = 'light' | 'dark'

interface AppContextValue {
  theme: Theme
  resolvedTheme: ResolvedTheme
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
  if (typeof window === 'undefined') return 'system'
  const stored = window.localStorage.getItem(THEME_KEY)
  if (stored === 'system' || stored === 'light' || stored === 'dark') return stored
  return 'system'
}

function readLang(): Lang {
  if (typeof window === 'undefined') return 'en'
  const stored = window.localStorage.getItem(LANG_KEY)
  if (stored === 'en' || stored === 'id') return stored
  return 'en'
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readTheme())
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark())
  const [lang, setLangState] = useState<Lang>(() => readLang())

  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme: ResolvedTheme =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolvedTheme === 'dark')
    window.localStorage.setItem(THEME_KEY, theme)
  }, [theme, resolvedTheme])

  useEffect(() => {
    document.documentElement.lang = lang
    window.localStorage.setItem(LANG_KEY, lang)
  }, [lang])

  const setTheme = useCallback((next: Theme) => setThemeState(next), [])
  const toggleTheme = useCallback(
    () =>
      setThemeState((prev) =>
        prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system',
      ),
    [],
  )
  const setLang = useCallback((next: Lang) => setLangState(next), [])

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      lang,
      setLang,
      t: (key, vars) => translate(lang, key, vars),
    }),
    [theme, resolvedTheme, lang, setTheme, toggleTheme, setLang],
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
