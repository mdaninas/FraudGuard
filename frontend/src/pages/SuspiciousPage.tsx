import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { DataTable } from '../components/DataTable'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { RiskBadge } from '../components/RiskBadge'
import { Segmented } from '../components/Segmented'
import { ErrorLine, LoadingLine } from '../components/StatusLine'
import { api } from '../lib/api'
import { describeError } from '../lib/errors'
import type { SuspiciousRow } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, formatCurrency } from '../lib/utils'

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
    <div className="space-y-6">
      <PageHeader title={t('suspicious.title')} description={t('suspicious.description')} art="watchlist" />

      <Segmented
        options={LIMITS.map((n) => ({ value: n, label: t('suspicious.topN', { n }) }))}
        value={limit}
        onChange={setLimit}
      />

      {isLoading && <LoadingLine text={t('suspicious.loading')} />}
      {isError && <ErrorLine text={`${t('suspicious.errorPrefix')}: ${describeError(error, t)}`} />}
      {data && <SuspiciousTable rows={data} onPick={(id) => navigate(`/?tx=${id}`)} />}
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
    <DataTable
      columns={[
        { label: t('suspicious.col.transaction') },
        { label: t('suspicious.col.score'), className: 'text-right' },
        { label: t('suspicious.col.risk') },
        { label: t('suspicious.col.amount'), className: 'text-right' },
        { label: t('suspicious.col.anomaly') },
        { label: t('suspicious.col.signals') },
        { label: '' },
      ]}
    >
      {rows.map((row) => (
        <tr
          key={row.transaction_id}
          onClick={() => onPick(row.transaction_id)}
          className="group cursor-pointer transition-colors hover:bg-canvas"
        >
          <td className="px-5 py-4 whitespace-nowrap">
            <div className="font-semibold tabular-nums">{row.transaction_id}</div>
            <div className="mt-0.5 text-[13px] text-text-muted">
              {row.payment_channel} · {row.authentication_type}
            </div>
          </td>
          <td className="px-5 py-4 text-right text-lg font-bold tabular-nums">
            {row.risk.risk_score}
          </td>
          <td className="px-5 py-4">
            <RiskBadge level={row.risk.risk_level} />
          </td>
          <td className="px-5 py-4 text-right font-medium tabular-nums">
            {formatCurrency(row.transaction_amount)}
          </td>
          <td className="px-5 py-4">
            <AnomalyBar value={row.anomaly_score} />
          </td>
          <td className="min-w-56 px-5 py-4 text-text-secondary">
            <span className="line-clamp-2 leading-relaxed">
              {row.risk.reasons.slice(0, 2).join(' · ')}
              {row.risk.reasons.length > 2 && ` · +${row.risk.reasons.length - 2}`}
            </span>
          </td>
          <td className="py-4 pr-4">
            {/* Its click bubbles to the row, which gives keyboard users the same action. */}
            <button
              type="button"
              aria-label={t('suspicious.open', { id: row.transaction_id })}
              className="grid size-9 place-items-center rounded-lg text-text-muted transition group-hover:translate-x-1 group-hover:text-text-primary"
            >
              <Icon name="go" />
            </button>
          </td>
        </tr>
      ))}
    </DataTable>
  )
}

function AnomalyBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  const tone =
    value >= 0.75 ? 'bg-risk-high' : value >= 0.5 ? 'bg-risk-medium' : 'bg-risk-low'
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-sunken">
        <div className={cn('h-full rounded-full', tone)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[13px] text-text-secondary tabular-nums">{value.toFixed(2)}</span>
    </div>
  )
}
