import { useApp, useT } from '../providers/AppContext'
import { Icon } from './Icon'

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp()
  const t = useT()

  const label =
    theme === 'system' ? t('theme.system') : theme === 'light' ? t('theme.light') : t('theme.dark')

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-lg text-text-muted transition-colors hover:text-text-primary"
    >
      <Icon name={theme} />
    </button>
  )
}
