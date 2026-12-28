import { cn } from '../lib/utils'

interface Props<T extends string | number> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
}: Props<T>) {
  return (
    <div className="inline-flex rounded-xl bg-sunken p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={cn(
            'rounded-lg font-medium whitespace-nowrap transition-colors',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-4 py-2 text-sm',
            value === opt.value
              ? 'bg-surface text-text-primary shadow-sm'
              : 'text-text-muted hover:text-text-primary',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
