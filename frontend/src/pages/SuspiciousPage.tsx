import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { RiskBadge } from '../components/RiskBadge'
import { api } from '../lib/api'
import type { SuspiciousRow } from '../lib/types'
import { useT } from '../providers/AppProviders'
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
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-text-muted">
            {t('suspicious.section')}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[34px]">
            {t('suspicious.title')}
          </h1>
          <p className="mt-1 max-w-xl text-[15px] text-text-secondary">
            {t('suspicious.description')}
          </p>
        </div>

        <div className="flex items-center gap-0.5 rounded-md border border-border bg-surface p-1">
          {LIMITS.map((n) => (
            <button
              key={n}
              onClick={() => setLimit(n)}
              className={cn(
                'rounded-sm px-3 py-1 text-xs font-medium transition-colors',
                limit === n
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t('suspicious.topN', { n })}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {isLoading && (
          <div className="flex items-center gap-3 px-6 py-8 text-sm text-text-secondary">
            <Loader2 className="size-4 animate-spin text-accent" />
            <span>{t('suspicious.loading')}</span>
          </div>
        )}
        {isError && (
          <div className="px-6 py-12 text-center text-sm text-risk-high">
            {t('suspicious.errorPrefix')}: {error.message}
          </div>
        )}
        {data && <SuspiciousTable rows={data} onPick={(id) => navigate(`/?tx=${id}`)} />}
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
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border bg-base text-left text-[11px] uppercase tracking-[0.16em] text-text-muted">
          <th className="px-5 py-3 font-medium">{t('suspicious.col.transaction')}</th>
          <th className="px-5 py-3 font-medium">{t('suspicious.col.amount')}</th>
          <th className="px-5 py-3 font-medium">{t('suspicious.col.anomaly')}</th>
          <th className="px-5 py-3 font-medium">{t('suspicious.col.score')}</th>
          <th className="px-5 py-3 font-medium">{t('suspicious.col.risk')}</th>
          <th className="px-5 py-3 font-medium">{t('suspicious.col.signals')}</th>
          <th className="px-5 py-3" />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const c = riskColor(row.risk.risk_level)
          return (
            <tr
              key={row.transaction_id}
              onClick={() => onPick(row.transaction_id)}
              className="group cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-base"
            >
              <td className="px-5 py-4">
                <span className="font-mono text-[13px] text-accent">{row.transaction_id}</span>
                <div className="mt-0.5 text-[11px] text-text-muted">
                  {row.payment_channel} · {row.authentication_type}
                </div>
              </td>
              <td className="px-5 py-4 font-mono text-text-primary">
                {formatCurrency(row.transaction_amount)}
              </td>
              <td className="px-5 py-4">
                <AnomalyBar value={row.anomaly_score} />
              </td>
              <td className="px-5 py-4">
                <span className={cn('font-mono text-lg font-semibold', c.text)}>
                  {row.risk.risk_score}
                </span>
              </td>
              <td className="px-5 py-4">
                <RiskBadge level={row.risk.risk_level} flagged={row.risk.flagged} />
              </td>
              <td className="max-w-xs px-5 py-4 text-text-secondary">
                <span className="line-clamp-2 text-[13px]">
                  {row.risk.reasons.slice(0, 2).join(' · ')}
                  {row.risk.reasons.length > 2 && ` · +${row.risk.reasons.length - 2}`}
                </span>
              </td>
              <td className="px-5 py-4 text-right">
                <ArrowUpRight className="ml-auto size-4 text-text-muted transition-colors group-hover:text-accent" />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function AnomalyBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  const tone = value >= 0.75 ? 'bg-risk-high' : value >= 0.5 ? 'bg-risk-medium' : 'bg-risk-low'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1 w-24 overflow-hidden rounded-full bg-border">
        <div className={cn('h-full rounded-full', tone)} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-[12px] text-text-secondary">{value.toFixed(2)}</span>
    </div>
  )
}
