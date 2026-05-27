import type { RiskLevel } from '../lib/types'
import { useT } from '../providers/AppProviders'
import { cn, riskColor } from '../lib/utils'
import type { TKey } from '../lib/i18n'

interface Props {
  level: RiskLevel
  className?: string
}

const LEVEL_KEY: Record<RiskLevel, TKey> = {
  Low: 'risk.low',
  Medium: 'risk.medium',
  High: 'risk.high',
}

// Dossier-style: flat colored block, mono uppercase, no radius.
export function RiskBadge({ level, className }: Props) {
  const t = useT()
  const c = riskColor(level)

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white',
        c.bgSolid,
        className,
      )}
    >
      {t(LEVEL_KEY[level])} {t('risk.suffix')}
    </span>
  )
}
