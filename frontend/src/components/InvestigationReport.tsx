import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileText,
  Gavel,
} from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'

import type { InvestigationReport as Report } from '../lib/types'
import { useT } from '../providers/AppProviders'
import type { TKey } from '../lib/i18n'
import { cn, parsePolicyReference, riskColor } from '../lib/utils'
import { RiskBadge } from './RiskBadge'
import { ScoreRing } from './ScoreRing'

interface Props {
  report: Report
}

export function InvestigationReport({ report }: Props) {
  const c = riskColor(report.risk_level)

  return (
    <div className="space-y-5">
      <SummaryCard report={report} accent={c} />
      <div className="grid gap-5 lg:grid-cols-2">
        <FactorsCard factors={report.suspicious_factors} />
        <ActionsCard actions={report.recommended_actions} />
      </div>
      <PolicyCard references={report.policy_references} />
      <AssessmentCard assessment={report.final_assessment} />
    </div>
  )
}

interface SummaryProps {
  report: Report
  accent: ReturnType<typeof riskColor>
}

function SummaryCard({ report, accent }: SummaryProps) {
  const t = useT()
  const headlineKey: TKey = report.flagged
    ? 'report.headlineFlag'
    : report.review_required
      ? 'report.headlineReview'
      : 'report.headlineClear'

  return (
    <article className="relative overflow-hidden rounded-lg border border-border bg-surface p-6 sm:p-8">
      <div className={cn('absolute inset-x-0 top-0 h-0.5', accent.bgSolid)} />

      <div className="flex flex-col-reverse items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-text-muted">
            <span>{t('report.label.transaction')}</span>
            <span className="font-mono text-accent">{report.transaction_id}</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-text-primary sm:text-[34px]">
            {t(headlineKey)}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-text-secondary">{t('report.summary')}</p>
        </div>
        <RiskBadge level={report.risk_level} flagged={report.flagged} />
      </div>

      <div className="mt-7 grid items-center gap-8 sm:grid-cols-[auto_1fr]">
        <ScoreRing score={report.risk_score} level={report.risk_level} />
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 text-sm">
          <Stat
            label={t('report.stat.flagged')}
            value={report.flagged ? t('report.stat.yes') : t('report.stat.no')}
            tone={report.flagged ? 'high' : 'neutral'}
          />
          <Stat
            label={t('report.stat.reviewNeeded')}
            value={report.review_required ? t('report.stat.yes') : t('report.stat.no')}
            tone={report.review_required ? 'medium' : 'neutral'}
          />
          <Stat
            label={t('report.stat.decisionSource')}
            value={report.flagged_by}
            mono
            wide
          />
          <Stat
            label={t('report.stat.factorCount')}
            value={`${report.suspicious_factors.length} ${t(
              report.suspicious_factors.length === 1 ? 'report.stat.signal' : 'report.stat.signals',
            )}`}
          />
        </dl>
      </div>
    </article>
  )
}

function Stat({
  label,
  value,
  tone = 'neutral',
  mono,
  wide,
}: {
  label: string
  value: string
  tone?: 'neutral' | 'medium' | 'high'
  mono?: boolean
  wide?: boolean
}) {
  const toneClass = {
    neutral: 'text-text-primary',
    medium: 'text-risk-medium',
    high: 'text-risk-high',
  }[tone]

  return (
    <div className={cn(wide && 'col-span-2')}>
      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted">{label}</dt>
      <dd className={cn('mt-1 truncate text-[15px] font-medium', toneClass, mono && 'font-mono')}>
        {value}
      </dd>
    </div>
  )
}

function FactorsCard({ factors }: { factors: string[] }) {
  const t = useT()
  return (
    <Card
      icon={<AlertTriangle className="size-4" />}
      title={t('report.card.factors.title')}
      subtitle={t('report.card.factors.subtitle')}
    >
      <ul className="space-y-2">
        {factors.length === 0 && (
          <li className="text-sm text-text-muted">{t('report.card.factors.empty')}</li>
        )}
        {factors.map((factor) => (
          <li
            key={factor}
            className="flex items-start gap-2 rounded-md border border-border bg-base px-3 py-2 text-sm text-text-secondary"
          >
            <span className="mt-1.5 size-1 rounded-full bg-accent" />
            <span>{factor}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ActionsCard({ actions }: { actions: string[] }) {
  const t = useT()
  return (
    <Card
      icon={<ClipboardList className="size-4" />}
      title={t('report.card.actions.title')}
      subtitle={t('report.card.actions.subtitle')}
    >
      <ul className="space-y-2.5">
        {actions.length === 0 && (
          <li className="text-sm text-text-muted">{t('report.card.actions.empty')}</li>
        )}
        {actions.map((action, idx) => (
          <li key={idx} className="flex items-start gap-3 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={2} />
            <span className="text-text-secondary">{action}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function PolicyCard({ references }: { references: string[] }) {
  const t = useT()
  return (
    <Card
      icon={<Gavel className="size-4" />}
      title={t('report.card.policy.title')}
      subtitle={t('report.card.policy.subtitle')}
    >
      <div className="grid gap-3 md:grid-cols-2">
        {references.length === 0 && (
          <p className="text-sm text-text-muted md:col-span-2">{t('report.card.policy.empty')}</p>
        )}
        {references.map((ref, idx) => (
          <PolicyItem key={idx} reference={ref} />
        ))}
      </div>
    </Card>
  )
}

function PolicyItem({ reference }: { reference: string }) {
  const t = useT()
  const { source, body } = parsePolicyReference(reference)
  const [expanded, setExpanded] = useState(false)

  return (
    <article className="flex flex-col gap-2 rounded-md border border-border bg-base p-4">
      <span className="self-start rounded-sm bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
        {source ?? t('report.card.policy.fallback')}
      </span>
      <p
        className={cn(
          'text-sm leading-relaxed text-text-secondary',
          !expanded && 'line-clamp-3',
        )}
      >
        {body}
      </p>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="self-end text-[12px] font-medium text-accent transition-colors hover:text-accent-bright"
      >
        {expanded ? t('report.policy.showLess') : t('report.policy.showMore')}
      </button>
    </article>
  )
}

function AssessmentCard({ assessment }: { assessment: string }) {
  const t = useT()
  return (
    <Card
      icon={<FileText className="size-4" />}
      title={t('report.card.assessment.title')}
      subtitle={t('report.card.assessment.subtitle')}
    >
      <p className="text-[15px] leading-relaxed text-text-primary">{assessment}</p>
    </Card>
  )
}

function Card({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-5 sm:p-6">
      <header className="mb-4 flex items-start gap-3">
        <div className="grid size-8 place-items-center rounded-md border border-border bg-base text-text-secondary">
          {icon}
        </div>
        <div>
          <h2 className="text-[15px] font-semibold text-text-primary">{title}</h2>
          {subtitle && <p className="text-xs text-text-muted">{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}
