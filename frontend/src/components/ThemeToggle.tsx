import { Monitor, Moon, Sun } from 'lucide-react'

import { useApp, useT } from '../providers/AppContext'

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp()
  const t = useT()

  const label =
    theme === 'system' ? t('theme.system') : theme === 'light' ? t('theme.light') : t('theme.dark')

  const Icon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center border border-inverse/40 text-inverse/80 transition-colors hover:border-inverse hover:text-inverse"
    >
      <Icon className="size-4" strokeWidth={2} />
    </button>
  )
}
