import type { RiskLevel } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, riskColor } from '../lib/utils'

interface Props {
  score: number
  level: RiskLevel
}

export function ScoreRing({ score, level }: Props) {
  const t = useT()
  const c = riskColor(level)
  const clamped = Math.max(0, Math.min(100, score))

  return (
    <div className="relative grid size-44 shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" className="stroke-sunken" />
        {clamped > 0 && (
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${clamped} 100`}
            className={cn('animate-arc', c.stroke)}
          />
        )}
      </svg>
      <div className="text-center">
        <div className="text-5xl leading-none font-bold tracking-tight tabular-nums">{clamped}</div>
        <div className="mt-1.5 text-[13px] text-text-muted">{t('score.suffix')}</div>
      </div>
    </div>
  )
}
