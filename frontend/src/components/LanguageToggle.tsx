import { useApp } from '../providers/AppProviders'
import type { Lang } from '../lib/i18n'
import { cn } from '../lib/utils'

const OPTIONS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'id', label: 'ID' },
]

export function LanguageToggle() {
  const { lang, setLang } = useApp()

  return (
    <div className="flex items-center rounded-md border border-border p-0.5 text-xs font-medium">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => setLang(opt.value)}
          aria-pressed={lang === opt.value}
          className={cn(
            'rounded-sm px-2 py-0.5 transition-colors',
            lang === opt.value
              ? 'bg-elevated text-text-primary'
              : 'text-text-secondary hover:text-text-primary',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
