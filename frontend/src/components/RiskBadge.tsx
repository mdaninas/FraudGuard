import type { RiskLevel } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, riskColor } from '../lib/utils'
import type { TKey } from '../lib/i18n'

interface Props {
  level: RiskLevel
  /** Replaces the default "High risk" text, keeping the level's colour. */
  label?: string
  className?: string
}

const LEVEL_KEY: Record<RiskLevel, TKey> = {
  Low: 'risk.badge.low',
  Medium: 'risk.badge.medium',
  High: 'risk.badge.high',
}

export function RiskBadge({ level, label, className }: Props) {
  const t = useT()
  const c = riskColor(level)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        c.bg,
        c.text,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', c.bgSolid)} />
      {label ?? t(LEVEL_KEY[level])}
    </span>
  )
}
