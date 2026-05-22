import { Monitor, Moon, Sun } from 'lucide-react'

import { useApp, useT } from '../providers/AppProviders'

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
      className="grid size-8 place-items-center rounded-md border border-border text-text-secondary transition-colors hover:border-border-bright hover:text-text-primary"
    >
      <Icon className="size-4" strokeWidth={2} />
    </button>
  )
}
