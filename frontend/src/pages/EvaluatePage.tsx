import { useQuery } from '@tanstack/react-query'
import { BarChart3, Info } from 'lucide-react'
import { useState } from 'react'

import { api } from '../lib/api'
import type { EvaluationResult } from '../lib/types'
import { useT } from '../providers/AppProviders'
import { cn, formatNumber } from '../lib/utils'

export function EvaluatePage() {
  const t = useT()
  const [threshold, setThreshold] = useState(70)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['evaluate', threshold],
    queryFn: () => api.evaluate(threshold),
  })

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-text-muted">
          {t('evaluate.section')}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[34px]">
          {t('evaluate.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] text-text-secondary">
          {t('evaluate.description')}
        </p>
      </div>

      <ThresholdSlider value={threshold} onChange={setThreshold} />

      {isLoading && <p className="text-sm text-text-secondary">{t('evaluate.loading')}</p>}
      {isError && (
        <p className="text-sm text-risk-high">
          {t('evaluate.errorPrefix')}: {error.message}
        </p>
      )}
      {data && <MetricsView result={data} />}
    </div>
  )
}

function ThresholdSlider({
  value,
  onChange,
}: {
  value: number
  onChange: (n: number) => void
}) {
  const t = useT()
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-text-muted">
            {t('evaluate.threshold.label')}
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {t('evaluate.threshold.helpPrefix')}{' '}
            <span className="font-mono text-text-primary">{value}</span>.
          </p>
        </div>
        <span className="font-mono text-3xl font-semibold text-accent">{value}</span>
      </div>
      <input
        type="range"
        min={20}
        max={90}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-4 w-full accent-[var(--color-accent)]"
      />
      <div className="mt-1 flex justify-between text-[11px] text-text-muted">
        <span>{t('evaluate.threshold.lo')}</span>
        <span>{t('evaluate.threshold.hi')}</span>
      </div>
    </div>
  )
}

function MetricsView({ result }: { result: EvaluationResult }) {
  const t = useT()
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={t('evaluate.metric.accuracy')}
          value={result.accuracy}
          hint={`${formatNumber(result.rows_evaluated)} ${t('evaluate.hint.rows')}`}
          tone="neutral"
        />
        <MetricCard
          label={t('evaluate.metric.precision')}
          value={result.precision}
          hint={t('evaluate.hint.precision')}
          tone="accent"
        />
        <MetricCard
          label={t('evaluate.metric.recall')}
          value={result.recall}
          hint={t('evaluate.hint.recall')}
          tone="medium"
        />
        <MetricCard
          label={t('evaluate.metric.f1')}
          value={result.f1}
          hint={t('evaluate.hint.f1')}
          tone="accent"
        />
      </div>

      <ConfusionMatrix cm={result.confusion_matrix} />

      <Note />
    </div>
  )
}

function MetricCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: number
  hint: string
  tone: 'neutral' | 'accent' | 'medium'
}) {
  const toneClass = {
    neutral: 'text-text-primary',
    accent: 'text-accent',
    medium: 'text-risk-medium',
  }[tone]
  return (
    <article className="rounded-lg border border-border bg-surface p-5">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-text-muted">{label}</p>
      <p className={cn('mt-2 font-mono text-[36px] font-semibold tracking-tight', toneClass)}>
        {value.toFixed(3)}
      </p>
      <p className="mt-2 text-xs text-text-muted">{hint}</p>
    </article>
  )
}

function ConfusionMatrix({
  cm,
}: {
  cm: EvaluationResult['confusion_matrix']
}) {
  const t = useT()
  const total = cm.true_positive + cm.false_positive + cm.false_negative + cm.true_negative
  const cell = (val: number, label: string, tone: 'positive' | 'negative') => {
    const pct = total > 0 ? (val / total) * 100 : 0
    return (
      <div className="rounded-md border border-border bg-base p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-text-muted">{label}</p>
        <p
          className={cn(
            'mt-2 font-mono text-[28px] font-semibold',
            tone === 'positive' ? 'text-risk-low' : 'text-risk-high',
          )}
        >
          {formatNumber(val)}
        </p>
        <p className="mt-1 text-xs text-text-muted">
          {pct.toFixed(1)}% {t('evaluate.cm.ofDataset')}
        </p>
      </div>
    )
  }

  return (
    <section className="rounded-lg border border-border bg-surface p-6">
      <header className="mb-5 flex items-start gap-3">
        <div className="grid size-8 place-items-center rounded-md border border-border bg-base text-text-secondary">
          <BarChart3 className="size-4" />
        </div>
        <div>
          <h2 className="text-[15px] font-semibold text-text-primary">{t('evaluate.cm.title')}</h2>
          <p className="text-xs text-text-muted">{t('evaluate.cm.subtitle')}</p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {cell(cm.true_positive, t('evaluate.cm.tp'), 'positive')}
        {cell(cm.false_positive, t('evaluate.cm.fp'), 'negative')}
        {cell(cm.false_negative, t('evaluate.cm.fn'), 'negative')}
        {cell(cm.true_negative, t('evaluate.cm.tn'), 'positive')}
      </div>
    </section>
  )
}

function Note() {
  const t = useT()
  return (
    <aside className="flex items-start gap-3 rounded-md border border-border bg-surface p-4 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-text-muted" />
      <p className="text-text-secondary">
        <strong className="font-semibold text-text-primary">{t('evaluate.note.heading')}</strong>{' '}
        {t('evaluate.note.body')}
      </p>
    </aside>
  )
}
