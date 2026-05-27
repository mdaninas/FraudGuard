import { useEffect, useState } from 'react'

import type { RiskLevel } from '../lib/types'
import { useT } from '../providers/AppProviders'
import type { TKey } from '../lib/i18n'
import { cn, riskColor } from '../lib/utils'

interface Props {
  score: number
  level: RiskLevel
  size?: 'sm' | 'md' | 'lg'
}

const LEVEL_KEY: Record<RiskLevel, TKey> = {
  Low: 'risk.low',
  Medium: 'risk.medium',
  High: 'risk.high',
}

const NUMBER_SIZE = {
  sm: 'text-[80px]',
  md: 'text-[120px]',
  lg: 'text-[168px]',
}

const LABEL_SIZE = {
  sm: 'text-[18px]',
  md: 'text-[24px]',
  lg: 'text-[28px]',
}

// Dossier: no ring. Hero score = giant numeric set in Inter Tight extrabold.
// Kept the filename `ScoreRing` for import compatibility.
export function ScoreRing({ score, level, size = 'lg' }: Props) {
  const t = useT()
  const c = riskColor(level)
  const clamped = Math.max(0, Math.min(100, score))

  // Soft count-up so the number "fills in" each render.
  const [animated, setAnimated] = useState(0)
  useEffect(() => {
    setAnimated(0)
    const id = window.setTimeout(() => setAnimated(clamped), 50)
    return () => window.clearTimeout(id)
  }, [clamped])

  return (
    <div className="flex items-baseline gap-3 leading-none">
      <span
        className={cn(
          'font-display font-extrabold -tracking-[0.05em] transition-all duration-700 ease-out',
          NUMBER_SIZE[size],
        )}
      >
        {animated}
      </span>
      <div className="flex flex-col gap-1.5">
        <div className="font-mono text-[12px] text-text-secondary">{t('score.suffix')}</div>
        <div
          className={cn(
            'font-display font-extrabold uppercase -tracking-[0.02em]',
            LABEL_SIZE[size],
            c.text,
          )}
        >
          {t(LEVEL_KEY[level])}
        </div>
      </div>
    </div>
  )
}
