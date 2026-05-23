import { useEffect, useState } from 'react'

import type { RiskLevel } from '../lib/types'
import { useT } from '../providers/AppProviders'
import { cn, riskColor } from '../lib/utils'

interface Props {
  score: number
  level: RiskLevel
  size?: number
}

export function ScoreRing({ score, level, size = 152 }: Props) {
  const t = useT()
  const c = riskColor(level)
  const radius = (size - 14) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))

  // Animate from 0 every time the score changes — gives a "fill up" feel on each new investigation.
  const [animated, setAnimated] = useState(0)
  useEffect(() => {
    setAnimated(0)
    const id = window.setTimeout(() => setAnimated(clamped), 50)
    return () => window.clearTimeout(id)
  }, [clamped])

  const offset = circumference - (animated / 100) * circumference

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-border"
          strokeWidth={6}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className={cn(c.stroke, 'transition-[stroke-dashoffset] duration-700 ease-out')}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('font-mono text-[44px] font-semibold tracking-tight leading-none', c.text)}>
          {clamped}
        </span>
        <span className="mt-2 text-[10px] font-medium uppercase tracking-[0.2em] text-text-muted">
          {t('score.suffix')}
        </span>
      </div>
    </div>
  )
}
