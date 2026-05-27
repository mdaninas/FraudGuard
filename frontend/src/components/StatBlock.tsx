import { cn } from '../lib/utils'

interface Props {
  kicker: string
  value: string | number
  suffix?: string
  delta?: string
  tone?: 'up' | 'down' | 'neutral'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const VALUE_SIZE = {
  sm: 'text-[36px]',
  md: 'text-[56px]',
  lg: 'text-[72px]',
}

export function StatBlock({
  kicker,
  value,
  suffix,
  delta,
  tone = 'neutral',
  size = 'md',
  className,
}: Props) {
  const deltaTone =
    tone === 'down' ? 'text-risk-high' : tone === 'up' ? 'text-risk-low' : 'text-text-secondary'

  return (
    <div className={cn('border-t-[1.5px] border-text-primary pt-2.5', className)}>
      <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary mb-2">
        {kicker}
      </div>
      <div className="flex items-baseline gap-1.5 leading-none">
        <span
          className={cn(
            'font-display font-extrabold -tracking-[0.04em]',
            VALUE_SIZE[size],
          )}
        >
          {value}
        </span>
        {suffix && (
          <span className="font-mono text-[14px] text-text-secondary">{suffix}</span>
        )}
      </div>
      {delta && (
        <div className={cn('font-mono text-[11px] mt-2 tracking-wide', deltaTone)}>
          {delta}
        </div>
      )}
    </div>
  )
}
