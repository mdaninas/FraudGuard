import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { SectionLabel } from '../components/SectionLabel'
import { StatBlock } from '../components/StatBlock'
import { ApiError, api } from '../lib/api'
import type { EvaluationResult, ScoringEngine } from '../lib/types'
import { useT } from '../providers/AppContext'
import { cn, formatNumber } from '../lib/utils'

export function EvaluatePage() {
  const t = useT()
  const [threshold, setThreshold] = useState(70)
  const [engine, setEngine] = useState<ScoringEngine>('rule')

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['evaluate', threshold, engine],
    queryFn: () => api.evaluate(threshold, engine),
    retry: false,
  })

  const mlNotTrained = isError && error instanceof ApiError && error.status === 503

  return (
    <div className="space-y-10">
      {/* Header */}
      <div>
        <div className="border-b-[1.5px] border-text-primary pb-3 flex flex-wrap items-baseline justify-between gap-3 font-mono text-[11px] tracking-[0.14em] uppercase">
          <span>{t('evaluate.section')} · LABELED SET</span>
          <span className="text-text-secondary">
            ENGINE · {engine === 'rule' ? t('evaluate.engine.rule') : t('evaluate.engine.ml')}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-text-primary mb-3">
              01 / TUNING
            </div>
            <h1 className="font-display text-[40px] sm:text-[48px] lg:text-[56px] font-extrabold -tracking-[0.04em] leading-[0.95] text-balance">
              {t('evaluate.title')}
            </h1>
            <p className="mt-4 max-w-2xl text-[14px] text-text-secondary leading-[1.55]">
              {t('evaluate.description')}
            </p>
          </div>
        </div>
      </div>

      <EngineToggle value={engine} onChange={setEngine} />

      <ThresholdSlider value={threshold} onChange={setThreshold} />

      {isLoading && (
        <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-text-secondary">
          {t('evaluate.loading')}
        </p>
      )}
      {mlNotTrained && (
        <div className="border-l-[3px] border-risk-high bg-surface p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-risk-high mb-2">
            ERROR
          </div>
          <p className="text-[13.5px] leading-[1.6] text-text-primary">
            {t('evaluate.engine.notTrained')}
          </p>
        </div>
      )}
      {isError && !mlNotTrained && (
        <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-risk-high">
          {t('evaluate.errorPrefix')}: {error.message}
        </p>
      )}
      {data && <MetricsView result={data} />}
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
    <div>
      <SectionLabel num="02" title={t('evaluate.engine.label')} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border-[1.5px] border-text-primary">
        {options.map((opt, i) => {
          const active = value === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={cn(
                'text-left p-5 transition-colors',
                i === 1 && 'border-t-[1.5px] md:border-t-0 md:border-l-[1.5px] border-text-primary',
                active ? 'bg-text-primary text-inverse' : 'bg-surface text-text-primary hover:bg-highlight',
              )}
            >
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <span className="font-display text-[20px] font-extrabold -tracking-[0.02em]">
                  {opt.label}
                </span>
                {active && (
                  <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-accent">
                    ACTIVE
                  </span>
                )}
              </div>
              <p
                className={cn(
                  'text-[13px] leading-[1.55]',
                  active ? 'opacity-80' : 'text-text-secondary',
                )}
              >
                {opt.desc}
              </p>
            </button>
          )
        })}
      </div>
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
    <div>
      <SectionLabel
        num="03"
        title={t('evaluate.threshold.label')}
        kicker="SCORE ≥ T → FLAGGED"
      />
      <div className="flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="font-display text-[80px] sm:text-[96px] font-extrabold -tracking-[0.05em] leading-[0.9] w-32 shrink-0">
          {value}
        </div>

        <div className="flex-1">
          {/* Zone bars + track */}
          <div className="relative h-9">
            {/* zone markers */}
            <div className="absolute left-0 top-3.5 h-2 w-[28.6%] bg-risk-low" />
            <div className="absolute left-[28.6%] top-3.5 h-2 w-[42.8%] bg-risk-medium" />
            <div className="absolute left-[71.4%] top-3.5 h-2 w-[28.6%] bg-risk-high" />
            {/* slider input */}
            <input
              type="range"
              aria-label={t('evaluate.threshold.label')}
              min={20}
              max={90}
              value={value}
              onChange={(e) => onChange(Number(e.target.value))}
              className="dossier-slider absolute inset-0 w-full"
              style={{ height: '36px' }}
            />
          </div>
          <div className="mt-4 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted">
            <span>20 · {t('risk.low').toUpperCase()}</span>
            <span>{t('risk.medium').toUpperCase()}</span>
            <span>{t('risk.high').toUpperCase()} · 90</span>
          </div>
          <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted flex justify-between">
            <span>{t('evaluate.threshold.lo')}</span>
            <span>{t('evaluate.threshold.hi')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function MetricsView({ result }: { result: EvaluationResult }) {
  const t = useT()
  return (
    <div className="space-y-10">
      <div>
        <SectionLabel num="04" title={t('evaluate.metrics.title')} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <StatBlock
            kicker={t('evaluate.metric.accuracy').toUpperCase()}
            value={(result.accuracy * 100).toFixed(1)}
            suffix="%"
            size="md"
          />
          <StatBlock
            kicker={t('evaluate.metric.precision').toUpperCase()}
            value={(result.precision * 100).toFixed(1)}
            suffix="%"
            size="md"
          />
          <StatBlock
            kicker={t('evaluate.metric.recall').toUpperCase()}
            value={(result.recall * 100).toFixed(1)}
            suffix="%"
            size="md"
          />
          <StatBlock
            kicker={t('evaluate.metric.f1').toUpperCase()}
            value={result.f1.toFixed(2)}
            size="md"
          />
        </div>
      </div>

      <ConfusionMatrix cm={result.confusion_matrix} total={result.rows_evaluated} />

      <Note engine={result.engine} />
    </div>
  )
}

function Cell({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: number | string
  sub: string
  tone: 'tp' | 'fp' | 'fn' | 'tn'
}) {
  const styles: Record<typeof tone, string> = {
    tp: 'bg-risk-low text-white',
    fp: 'bg-accent text-text-primary',
    fn: 'bg-risk-high text-white',
    tn: 'bg-surface text-text-primary border-[1.5px] border-text-primary',
  }
  return (
    <div
      className={cn(
        'p-5 flex flex-col justify-between min-h-[168px]',
        styles[tone],
      )}
    >
      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
        {label}
      </div>
      <div>
        <div className="font-display text-[56px] sm:text-[72px] font-extrabold -tracking-[0.04em] leading-[0.9]">
          {value}
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.08em] mt-2 opacity-70">
          {sub}
        </div>
      </div>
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

  return (
    <div>
      <SectionLabel
        num="05"
        title={t('evaluate.cm.title')}
        kicker={`N = ${formatNumber(total)}`}
      />

      <div
        className="grid gap-0"
        style={{
          gridTemplateColumns: '120px 1fr 1fr',
          gridTemplateRows: '32px 1fr 1fr',
        }}
      >
        <div />
        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted text-center pb-2">
          PREDICTED FRAUD
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted text-center pb-2">
          PREDICTED CLEAN
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted flex items-center justify-center text-center">
          ACTUAL
          <br />
          FRAUD
        </div>
        <Cell
          label={t('evaluate.cm.tp')}
          value={formatNumber(cm.true_positive)}
          sub={`${((cm.true_positive / (total || 1)) * 100).toFixed(1)}% ${t('evaluate.cm.ofDataset')}`}
          tone="tp"
        />
        <Cell
          label={t('evaluate.cm.fn')}
          value={formatNumber(cm.false_negative)}
          sub={t('evaluate.cm.fnSub').toUpperCase()}
          tone="fn"
        />
        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted flex items-center justify-center text-center">
          ACTUAL
          <br />
          CLEAN
        </div>
        <Cell
          label={t('evaluate.cm.fp')}
          value={formatNumber(cm.false_positive)}
          sub={t('evaluate.cm.fpSub').toUpperCase()}
          tone="fp"
        />
        <Cell
          label={t('evaluate.cm.tn')}
          value={formatNumber(cm.true_negative)}
          sub={`${((cm.true_negative / (total || 1)) * 100).toFixed(1)}% ${t('evaluate.cm.ofDataset')}`}
          tone="tn"
        />
      </div>
    </div>
  )
}

function Note({ engine }: { engine: ScoringEngine }) {
  const t = useT()
  return (
    <aside className="border-l-[3px] border-accent bg-surface p-5">
      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-accent mb-2">
        NOTE
      </div>
      <p className="text-[13.5px] leading-[1.6] text-text-primary">
        <strong className="font-semibold">{t(engine === 'ml' ? 'evaluate.note.mlHeading' : 'evaluate.note.heading')}</strong>{' '}
        {t(engine === 'ml' ? 'evaluate.note.mlBody' : 'evaluate.note.body')}
      </p>
    </aside>
  )
}
