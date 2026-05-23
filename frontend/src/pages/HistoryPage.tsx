import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { RiskBadge } from '../components/RiskBadge'
import { api } from '../lib/api'
import type { InvestigationLog } from '../lib/types'
import { useT } from '../providers/AppProviders'
import { cn, riskColor } from '../lib/utils'

const LIMITS = [20, 50, 100]

function formatTimestamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function HistoryPage() {
  const t = useT()
  const [limit, setLimit] = useState(20)
  const navigate = useNavigate()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['investigations', limit],
    queryFn: () => api.listInvestigations(limit),
  })

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-text-muted">
            {t('history.section')}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[34px]">
            {t('history.title')}
          </h1>
          <p className="mt-1 max-w-xl text-[15px] text-text-secondary">
            {t('history.description')}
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
              {t('history.limitN', { n })}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {isLoading && (
          <div className="flex items-center gap-3 px-6 py-8 text-sm text-text-secondary">
            <Loader2 className="size-4 animate-spin text-accent" />
            <span>{t('history.loading')}</span>
          </div>
        )}
        {isError && (
          <div className="px-6 py-12 text-center text-sm text-risk-high">
            {t('suspicious.errorPrefix')}: {error.message}
          </div>
        )}
        {data && data.length === 0 && (
          <div className="px-6 py-12 text-center text-sm text-text-secondary">
            {t('history.empty')}
          </div>
        )}
        {data && data.length > 0 && (
          <HistoryTable rows={data} onPick={(id) => navigate(`/?tx=${id}`)} />
        )}
      </div>
    </div>
  )
}

interface TableProps {
  rows: InvestigationLog[]
  onPick: (id: string) => void
}

function HistoryTable({ rows, onPick }: TableProps) {
  const t = useT()
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border bg-base text-left text-[11px] uppercase tracking-[0.16em] text-text-muted">
          <th className="px-5 py-3 font-medium">{t('history.col.timestamp')}</th>
          <th className="px-5 py-3 font-medium">{t('history.col.transaction')}</th>
          <th className="px-5 py-3 font-medium">{t('history.col.score')}</th>
          <th className="px-5 py-3 font-medium">{t('history.col.risk')}</th>
          <th className="px-5 py-3 font-medium">{t('history.col.summary')}</th>
          <th className="px-5 py-3" />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const c = riskColor(row.risk_level)
          return (
            <tr
              key={row.id}
              onClick={() => onPick(row.transaction_id)}
              className="group cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-base"
            >
              <td className="px-5 py-4 font-mono text-[12px] text-text-secondary">
                {formatTimestamp(row.created_at)}
              </td>
              <td className="px-5 py-4">
                <span className="font-mono text-[13px] text-accent">{row.transaction_id}</span>
              </td>
              <td className="px-5 py-4">
                <span className={cn('font-mono text-lg font-semibold', c.text)}>
                  {row.risk_score}
                </span>
              </td>
              <td className="px-5 py-4">
                <RiskBadge level={row.risk_level} flagged={row.flagged} />
              </td>
              <td className="max-w-md px-5 py-4 text-text-secondary">
                <span className="line-clamp-2 text-[13px]">{row.final_assessment}</span>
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
