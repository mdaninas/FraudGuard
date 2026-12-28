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
    <div className={cn('flex', size === 'sm' ? 'gap-1' : 'gap-6 border-b border-border')}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={cn(
            'border-b-[3px] font-semibold whitespace-nowrap transition-colors',
            size === 'sm' ? 'px-1.5 py-1 text-[13px]' : '-mb-px pt-1 pb-3 text-[15px]',
            value === opt.value
              ? 'border-spark text-text-primary'
              : 'border-transparent text-text-muted hover:text-text-primary',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
