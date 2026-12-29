import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { Card } from '../components/Card'
import { PageHeader } from '../components/PageHeader'
import { ErrorLine, LoadingLine } from '../components/StatusLine'
import { ApiError, api } from '../lib/api'
import { describeError } from '../lib/errors'
import type { EvaluationResult, ScoringEngine } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, formatNumber } from '../lib/utils'

export function EvaluatePage() {
  const t = useT()
  const [threshold, setThreshold] = useState(70)
  const [engine, setEngine] = useState<ScoringEngine>('rule')

  // Dragging the slider passes many values; ask the server only for the last one.
  const [settled, setSettled] = useState(threshold)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(threshold), 200)
    return () => clearTimeout(timer)
  }, [threshold])

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['evaluate', settled, engine],
    queryFn: () => api.evaluate(settled, engine),
    placeholderData: keepPreviousData,
    retry: false,
  })

  const mlNotTrained = isError && engine === 'ml' && error instanceof ApiError && error.status === 503

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('evaluate.title')}
        description={t('evaluate.description')}
        art="evaluate"
      />

      <EngineToggle value={engine} onChange={setEngine} />

      <ThresholdSlider value={threshold} onChange={setThreshold} />

      {isLoading && <LoadingLine text={t('evaluate.loading')} />}
      {mlNotTrained && <ErrorLine text={t('evaluate.engine.notTrained')} />}
      {isError && !mlNotTrained && (
        <ErrorLine text={`${t('evaluate.errorPrefix')}: ${describeError(error, t)}`} />
      )}
      {data && !isError && <MetricsView result={data} />}
    </div>
  )
}

function EngineToggle({
  value,
  onChange,
}: {
  value: ScoringEngine
  onChange: (e: ScoringEngine) => void
}) {
  const t = useT()
  const options: { id: ScoringEngine; label: string; desc: string }[] = [
    {
      id: 'rule',
      label: t('evaluate.engine.rule'),
      desc: t('evaluate.engine.ruleDescription'),
    },
    {
      id: 'ml',
      label: t('evaluate.engine.ml'),
      desc: t('evaluate.engine.mlDescription'),
    },
  ]

  return (
    <div role="group" aria-label={t('evaluate.engine.label')} className="grid gap-4 md:grid-cols-2">
      {options.map((opt) => {
        const active = value === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            className={cn(
              'flex min-w-0 flex-col rounded-2xl border p-5 text-left shadow-card transition-colors sm:p-6',
              active
                ? 'border-accent bg-surface ring-1 ring-accent'
                : 'border-border bg-surface hover:border-accent',
            )}
          >
            <span className="flex w-full items-center justify-between gap-3 text-base font-semibold">
              {opt.label}
              <span
                aria-hidden="true"
                className={cn(
                  'size-5 rounded-full border-[5px]',
                  active ? 'border-accent bg-spark' : 'border-sunken',
                )}
              />
            </span>
            <span className="mt-2 text-sm leading-relaxed break-words text-text-secondary">
              {opt.desc}
            </span>
          </button>
        )
      })}
    </div>
  )
}

const T_MIN = 20
const T_MAX = 90
// Risk bands: Low < 40, Medium 40-69, High >= 70.
const BANDS = [
  { key: 'risk.low', span: 40 - T_MIN, tone: 'bg-risk-low' },
  { key: 'risk.medium', span: 70 - 40, tone: 'bg-risk-medium' },
  { key: 'risk.high', span: T_MAX - 70, tone: 'bg-risk-high' },
] as const

function ThresholdSlider({
  value,
  onChange,
}: {
  value: number
  onChange: (n: number) => void
}) {
  const t = useT()

  return (
    <Card title={t('evaluate.threshold.label')} aside={`${t('evaluate.threshold.helpPrefix')} ${value}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
        <div className="text-5xl leading-none font-bold tracking-tight tabular-nums sm:w-20">
          {value}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-6">
            {/* Inset by half the thumb so each band lines up with the thumb centre. */}
            <div className="absolute inset-x-3 top-2 flex h-2 gap-1">
              {BANDS.map((band) => (
                <div
                  key={band.key}
                  className={cn('rounded-full opacity-70', band.tone)}
                  style={{ flex: `${band.span} 1 0` }}
                />
              ))}
            </div>
            <input
              type="range"
              aria-label={t('evaluate.threshold.label')}
              min={T_MIN}
              max={T_MAX}
              value={value}
              onChange={(e) => onChange(Number(e.target.value))}
              className="slider absolute inset-0 h-6 w-full rounded-full"
            />
          </div>
          <div className="mt-2 flex gap-1 px-3 text-center text-[13px] font-medium text-text-secondary">
            {BANDS.map((band) => (
              <span key={band.key} style={{ flex: `${band.span} 1 0` }}>
                {t(band.key)}
              </span>
            ))}
          </div>
          <div className="mt-2 flex justify-between gap-4 px-3 text-[13px] text-text-muted">
            <span>{t('evaluate.threshold.lo')}</span>
            <span className="text-right">{t('evaluate.threshold.hi')}</span>
          </div>
        </div>
      </div>
    </Card>
  )
}

function MetricsView({ result }: { result: EvaluationResult }) {
  const t = useT()
  const metrics = [
    { label: t('evaluate.metric.accuracy'), value: `${(result.accuracy * 100).toFixed(1)}%`, ratio: result.accuracy },
    { label: t('evaluate.metric.precision'), value: `${(result.precision * 100).toFixed(1)}%`, ratio: result.precision },
    { label: t('evaluate.metric.recall'), value: `${(result.recall * 100).toFixed(1)}%`, ratio: result.recall },
    { label: t('evaluate.metric.f1'), value: result.f1.toFixed(2), ratio: result.f1 },
  ]
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.label}>
            <div className="text-sm text-text-muted">{m.label}</div>
            <div className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight tabular-nums sm:text-[34px]">
              {m.value}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${m.ratio * 100}%` }}
              />
            </div>
          </Card>
        ))}
      </div>

      <ConfusionMatrix cm={result.confusion_matrix} total={result.rows_evaluated} />

      <Note result={result} />
    </>
  )
}

function Cell({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: string
  sub: string
  tone: 'good' | 'warn' | 'bad' | 'neutral'
}) {
  const styles: Record<typeof tone, string> = {
    good: 'bg-risk-low-soft text-risk-low',
    warn: 'bg-risk-medium-soft text-risk-medium',
    bad: 'bg-risk-high-soft text-risk-high',
    neutral: 'bg-sunken text-text-primary',
  }
  return (
    <div className={cn('min-w-0 self-stretch rounded-xl p-4 sm:p-5', styles[tone])}>
      <div className="text-[13px] font-semibold">{label}</div>
      <div className="mt-2 text-[26px] leading-tight font-bold tracking-tight tabular-nums sm:text-4xl">
        {value}
      </div>
      <div className="mt-1 text-[13px] text-text-secondary">{sub}</div>
    </div>
  )
}

function ConfusionMatrix({
  cm,
  total,
}: {
  cm: EvaluationResult['confusion_matrix']
  total: number
}) {
  const t = useT()
  const share = (n: number) => `${((n / (total || 1)) * 100).toFixed(1)}% ${t('evaluate.cm.ofDataset')}`
  const axis = 'text-[13px] font-medium text-text-muted'

  return (
    <Card
      title={t('evaluate.cm.title')}
      aside={`${formatNumber(total)} ${t('evaluate.hint.rows')}`}
    >
      <div className="grid grid-cols-[3.75rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3">
        <div />
        <div className={cn(axis, 'text-center')}>{t('evaluate.cm.predictedFraud')}</div>
        <div className={cn(axis, 'text-center')}>{t('evaluate.cm.predictedClean')}</div>

        <div className={axis}>{t('evaluate.cm.actualFraud')}</div>
        <Cell
          label={t('evaluate.cm.tp')}
          value={formatNumber(cm.true_positive)}
          sub={share(cm.true_positive)}
          tone="good"
        />
        <Cell
          label={t('evaluate.cm.fn')}
          value={formatNumber(cm.false_negative)}
          sub={t('evaluate.cm.fnSub')}
          tone="bad"
        />

        <div className={axis}>{t('evaluate.cm.actualClean')}</div>
        <Cell
          label={t('evaluate.cm.fp')}
          value={formatNumber(cm.false_positive)}
          sub={t('evaluate.cm.fpSub')}
          tone="warn"
        />
        <Cell
          label={t('evaluate.cm.tn')}
          value={formatNumber(cm.true_negative)}
          sub={share(cm.true_negative)}
          tone="neutral"
        />
      </div>
    </Card>
  )
}

function Note({ result }: { result: EvaluationResult }) {
  const t = useT()
  const { baseline } = result
  const percent = (n: number) => `${(n * 100).toFixed(1)}%`
  return (
    <aside className="flex gap-4 rounded-2xl bg-accent-soft p-5 sm:p-6">
      <span aria-hidden="true" className="mt-1.5 size-3 shrink-0 rounded-full bg-spark" />
      <p className="max-w-3xl min-w-0 text-[15px] leading-relaxed text-text-secondary">
        <strong className="font-semibold text-text-primary">
          {t('evaluate.note.heading')}
        </strong>{' '}
        {t('evaluate.note.body', {
          min: baseline.anomaly_min.toFixed(2),
          precision: percent(baseline.precision),
          recall: percent(baseline.recall),
          f1: baseline.f1.toFixed(2),
        })}
      </p>
    </aside>
  )
}
