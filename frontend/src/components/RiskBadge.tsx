import type { RiskLevel } from '../lib/types'
import { useT } from '../providers/AppProviders'
import { cn, riskColor } from '../lib/utils'
import type { TKey } from '../lib/i18n'

interface Props {
  level: RiskLevel
  flagged?: boolean
  className?: string
}

const LEVEL_KEY: Record<RiskLevel, TKey> = {
  Low: 'risk.low',
  Medium: 'risk.medium',
  High: 'risk.high',
}

export function RiskBadge({ level, flagged, className }: Props) {
  const t = useT()
  const c = riskColor(level)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em]',
        c.bg,
        c.border,
        c.text,
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full bg-current', flagged && 'animate-pulse')} />
      {t(LEVEL_KEY[level])} {t('risk.suffix')}
    </span>
  )
}
