import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { Card } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { Icon } from '../components/Icon'
import { InvestigationReport } from '../components/InvestigationReport'
import { PageHeader } from '../components/PageHeader'
import { RiskBadge } from '../components/RiskBadge'
import { Segmented } from '../components/Segmented'
import { ErrorLine, LoadingLine } from '../components/StatusLine'
import { api } from '../lib/api'
import { describeError } from '../lib/errors'
import type { InvestigationLog } from '../lib/types'
import { useT } from '../providers/AppContext'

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
    <div className="space-y-6">
      <Link
        to="/history"
        className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:text-accent-strong"
      >
        <Icon name="back" />
        {t('history.title')}
      </Link>
      {isLoading && <LoadingLine text={t('history.loading')} />}
      {error && <ErrorLine text={`${t('suspicious.errorPrefix')}: ${describeError(error, t)}`} />}
      {data && <InvestigationReport report={data} headingAs="h1" />}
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
    <div className="space-y-6">
      <PageHeader title={t('history.title')} description={t('history.description')} art="history" />

      <Segmented
        options={LIMITS.map((n) => ({ value: n, label: t('history.limitN', { n }) }))}
        value={limit}
        onChange={setLimit}
      />

      {isLoading && <LoadingLine text={t('history.loading')} />}
      {isError && <ErrorLine text={`${t('suspicious.errorPrefix')}: ${describeError(error, t)}`} />}
      {data && data.length === 0 && (
        <Card className="py-12 text-center text-[15px] text-text-secondary sm:py-14">
          {t('history.empty')}
        </Card>
      )}
      {data && data.length > 0 && <HistoryTable rows={data} />}
    </div>
  )
}

function HistoryTable({ rows }: { rows: InvestigationLog[] }) {
  const t = useT()
  return (
    <DataTable
      columns={[
        { label: t('history.col.transaction') },
        { label: t('history.col.score'), className: 'text-right' },
        { label: t('history.col.risk') },
        { label: t('history.col.summary') },
        { label: t('history.col.timestamp') },
      ]}
    >
      {rows.map((row) => {
        const { date, time } = formatTimestamp(row.created_at)
        return (
          <tr key={row.id} className="transition-colors hover:bg-canvas">
            <td className="px-5 py-4">
              <Link
                to={`/history?report=${row.id}`}
                className="font-semibold text-accent tabular-nums hover:underline hover:underline-offset-4"
              >
                {row.transaction_id}
              </Link>
            </td>
            <td className="px-5 py-4 text-right text-lg font-bold tabular-nums">{row.risk_score}</td>
            <td className="px-5 py-4">
              <RiskBadge
                level={row.risk_level}
                label={row.flagged ? t('report.stat.flagged') : undefined}
              />
            </td>
            <td className="min-w-64 px-5 py-4 text-text-secondary">
              <span className="line-clamp-2 leading-relaxed">{row.final_assessment}</span>
            </td>
            <td className="px-5 py-4 whitespace-nowrap tabular-nums">
              <div>{date}</div>
              <div className="text-[13px] text-text-muted">{time}</div>
            </td>
          </tr>
        )
      })}
    </DataTable>
  )
}
