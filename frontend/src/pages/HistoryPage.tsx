import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { api } from '../lib/api'
import type { InvestigationLog } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, riskColor } from '../lib/utils'
import { InvestigationReport } from '../components/InvestigationReport'

const LIMITS = [20, 50, 100]

function formatTimestamp(iso: string): { date: string; time: string } {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date: iso, time: '' }
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
  }
}

export function HistoryPage() {
  const [searchParams] = useSearchParams()
  const reportId = searchParams.get('report')
  return reportId !== null ? <SavedReport id={reportId} /> : <HistoryList />
}

function SavedReport({ id }: { id: string }) {
  const t = useT()
  const { data, isLoading, error } = useQuery({
    queryKey: ['investigation', id],
    queryFn: () => api.getInvestigation(id),
    retry: false,
  })
  return (
    <div className="space-y-8">
      <Link to="/history" className="font-mono text-sm underline">← {t('history.title')}</Link>
      {isLoading && <p role="status">{t('history.loading')}</p>}
      {error && <p role="alert" className="text-risk-high">{t('suspicious.errorPrefix')}: {error.message}</p>}
      {data && <InvestigationReport report={data} />}
    </div>
  )
}

function HistoryList() {
  const t = useT()
  const [limit, setLimit] = useState(20)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['investigations', limit],
    queryFn: () => api.listInvestigations(limit),
  })

  return (
    <div className="space-y-8">
      <div>
        <div className="border-b-[1.5px] border-text-primary pb-3 flex flex-wrap items-baseline justify-between gap-3 font-mono text-[11px] tracking-[0.14em] uppercase">
          <span>AUDIT LOG · APPEND-ONLY</span>
          <span className="text-text-secondary">
            {data ? `${data.length} ENTRIES SHOWN` : '— —'}
          </span>
        </div>

        <div className="mt-6 flex items-end justify-between gap-6 flex-wrap">
          <h1 className="font-display text-[44px] sm:text-[56px] lg:text-[64px] font-extrabold -tracking-[0.04em] leading-[0.95] max-w-2xl text-balance">
            {t('history.title')}.
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            {t('history.description')}
          </p>
        </div>
      </div>

      {/* Limit selector */}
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
            {t('history.limitN', { n })}
          </button>
        ))}
      </div>

      {/* Log table */}
      <div>
        {isLoading && (
          <div className="flex items-center gap-3 py-8 text-sm text-text-secondary">
            <Loader2 className="size-4 animate-spin text-accent" />
            <span>{t('history.loading')}</span>
          </div>
        )}
        {isError && (
          <div className="py-12 text-center text-sm text-risk-high">
            {t('suspicious.errorPrefix')}: {error.message}
          </div>
        )}
        {data && data.length === 0 && (
          <div className="border-[1.5px] border-text-primary px-6 py-12 text-center text-sm text-text-secondary">
            {t('history.empty')}
          </div>
        )}
        {data && data.length > 0 && (
          <HistoryTable rows={data} />
        )}
      </div>
    </div>
  )
}

interface TableProps {
  rows: InvestigationLog[]
}

function HistoryTable({ rows }: TableProps) {
  const t = useT()
  return (
    <div className="overflow-x-auto border-[1.5px] border-text-primary">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-text-primary text-inverse font-mono text-[10px] uppercase tracking-[0.14em] font-bold text-left">
            <th className="px-4 py-2.5 w-[140px]">{t('history.col.timestamp')}</th>
            <th className="px-4 py-2.5">{t('history.col.transaction')}</th>
            <th className="px-4 py-2.5 text-right w-[80px]">{t('history.col.score')}</th>
            <th className="px-4 py-2.5 w-[100px]">{t('history.col.risk')}</th>
            <th className="px-4 py-2.5">{t('history.col.summary')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const c = riskColor(row.risk_level)
            const { date, time } = formatTimestamp(row.created_at)
            return (
              <tr
                key={row.id}
                className={cn(
                  'group transition-colors hover:bg-highlight',
                  idx > 0 && 'border-t border-border-muted',
                )}
              >
                <td className="px-4 py-3 font-mono text-[11px] text-text-secondary whitespace-nowrap">
                  <div className="text-text-primary">{time}</div>
                  <div className="text-text-muted">{date}</div>
                </td>
                <td className="px-4 py-3">
                  <Link to={`/history?report=${row.id}`} className="font-mono text-[12.5px] text-text-primary font-medium underline underline-offset-4">
                    {row.transaction_id}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className={cn('font-display text-[20px] font-extrabold -tracking-[0.03em]', c.text)}>
                    {row.risk_score}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-block px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white',
                      c.bgSolid,
                    )}
                  >
                    {row.flagged ? 'FLAGGED' : row.risk_level}
                  </span>
                </td>
                <td className="max-w-[420px] px-4 py-3 text-text-secondary">
                  <span className="line-clamp-2 text-[12.5px] leading-[1.45]">
                    {row.final_assessment}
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
