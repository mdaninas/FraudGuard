import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { api } from '../lib/api'
import type { SuspiciousRow } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, formatCurrency, riskColor } from '../lib/utils'

const LIMITS = [10, 25, 50]

export function SuspiciousPage() {
  const t = useT()
  const [limit, setLimit] = useState(10)
  const navigate = useNavigate()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['suspicious', limit],
    queryFn: () => api.listSuspicious(limit),
  })

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="border-b-[1.5px] border-text-primary pb-3 flex flex-wrap items-baseline justify-between gap-3 font-mono text-[11px] tracking-[0.14em] uppercase">
          <span>{t('suspicious.section')} · LIVE</span>
          <span className="text-text-secondary">
            {data ? `${data.length} SHOWN` : '— —'}
          </span>
        </div>

        <div className="mt-6 flex items-end justify-between gap-6 flex-wrap">
          <h1 className="font-display text-[44px] sm:text-[56px] lg:text-[64px] font-extrabold -tracking-[0.04em] leading-[0.95] max-w-2xl text-balance">
            {t('suspicious.title')}.
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            {t('suspicious.description')}
          </p>
        </div>
      </div>

      {/* Filter strip */}
      <div className="flex items-stretch border-[1.5px] border-text-primary">
        {LIMITS.map((n, i) => (
          <button
            key={n}
            onClick={() => setLimit(n)}
            className={cn(
              'px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-opacity',
              i > 0 && 'border-l-[1.5px] border-text-primary',
              limit === n
                ? 'bg-text-primary text-inverse'
                : 'text-text-primary hover:opacity-70',
            )}
          >
            {t('suspicious.topN', { n })}
          </button>
        ))}
        <div className="flex-1 px-5 py-2.5 border-l-[1.5px] border-text-primary font-mono text-[11px] tracking-[0.08em] uppercase text-text-muted flex items-center">
          FILTER ▾ &nbsp;·&nbsp; AMOUNT: ALL &nbsp;·&nbsp; AGE: ≤ 24H
        </div>
      </div>

      {/* Table */}
      <div>
        {isLoading && (
          <div className="flex items-center gap-3 py-8 text-sm text-text-secondary">
            <Loader2 className="size-4 animate-spin text-accent" />
            <span>{t('suspicious.loading')}</span>
          </div>
        )}
        {isError && (
          <div className="py-12 text-center text-sm text-risk-high">
            {t('suspicious.errorPrefix')}: {error.message}
          </div>
        )}
        {data && (
          <SuspiciousTable rows={data} onPick={(id) => navigate(`/?tx=${id}`)} />
        )}
      </div>
    </div>
  )
}

interface TableProps {
  rows: SuspiciousRow[]
  onPick: (id: string) => void
}

function SuspiciousTable({ rows, onPick }: TableProps) {
  const t = useT()
  return (
    <div className="border-[1.5px] border-text-primary">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-text-primary text-inverse font-mono text-[10px] uppercase tracking-[0.14em] font-bold text-left">
            <th className="px-4 py-2.5 text-right w-[80px]">{t('suspicious.col.score')}</th>
            <th className="px-4 py-2.5 w-[80px]">{t('suspicious.col.risk')}</th>
            <th className="px-4 py-2.5">{t('suspicious.col.transaction')}</th>
            <th className="px-4 py-2.5 text-right">{t('suspicious.col.amount')}</th>
            <th className="px-4 py-2.5 w-[140px]">{t('suspicious.col.anomaly')}</th>
            <th className="px-4 py-2.5">{t('suspicious.col.signals')}</th>
            <th className="px-4 py-2.5 w-[80px] text-right" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const c = riskColor(row.risk.risk_level)
            return (
              <tr
                key={row.transaction_id}
                onClick={() => onPick(row.transaction_id)}
                className={cn(
                  'group cursor-pointer transition-colors hover:bg-highlight',
                  idx > 0 && 'border-t border-border-muted',
                )}
              >
                <td className="px-4 py-3 text-right">
                  <span className={cn('font-display text-[22px] font-extrabold -tracking-[0.03em]', c.text)}>
                    {row.risk.risk_score}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'font-mono text-[10px] font-bold uppercase tracking-[0.14em]',
                      c.text,
                    )}
                  >
                    {row.risk.risk_level}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="font-mono text-[12.5px] text-text-primary font-medium">
                    {row.transaction_id}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-text-muted">
                    {row.payment_channel} · {row.authentication_type}
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-mono text-[13px]">
                  {formatCurrency(row.transaction_amount)}
                </td>
                <td className="px-4 py-3">
                  <AnomalyBar value={row.anomaly_score} />
                </td>
                <td className="max-w-[280px] px-4 py-3 text-text-secondary">
                  <span className="line-clamp-2 text-[12.5px] leading-[1.4]">
                    {row.risk.reasons.slice(0, 2).join(' · ')}
                    {row.risk.reasons.length > 2 && ` · +${row.risk.reasons.length - 2}`}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                    OPEN →
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function AnomalyBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  const tone =
    value >= 0.75 ? 'bg-risk-high' : value >= 0.5 ? 'bg-risk-medium' : 'bg-risk-low'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full border border-text-primary bg-surface">
        <div className={cn('h-full', tone)} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-[11px] text-text-secondary w-8 text-right shrink-0">
        {value.toFixed(2)}
      </span>
    </div>
  )
}
