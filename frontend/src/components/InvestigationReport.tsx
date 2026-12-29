import { useState } from 'react'

import type { InvestigationReport as Report } from '../lib/types'
import { useT } from '../providers/AppContext'
import type { TKey } from '../lib/i18n'
import { cn, parsePolicyReference, riskColor } from '../lib/utils'
import { Card } from './Card'
import { Icon } from './Icon'
import { RiskBadge } from './RiskBadge'
import { ScoreRing } from './ScoreRing'

interface Props {
  report: Report
  /** Use h1 when the report is the whole page. */
  headingAs?: 'h1' | 'h2'
}

export function InvestigationReport({ report, headingAs: Heading = 'h2' }: Props) {
  const t = useT()
  const c = riskColor(report.risk_level)

  const headlineKey: TKey = report.flagged
    ? 'report.headlineFlag'
    : report.review_required
      ? 'report.headlineReview'
      : 'report.headlineClear'

  const yesNo = (value: boolean) => t(value ? 'report.stat.yes' : 'report.stat.no')
  const facts = [
    { label: t('report.label.transaction'), value: report.transaction_id },
    { label: t('report.stat.flagged'), value: yesNo(report.flagged) },
    { label: t('report.stat.reviewNeeded'), value: yesNo(report.review_required) },
    { label: t('report.stat.decisionSource'), value: report.flagged_by.replace(/_/g, ' ') },
  ]

  return (
    <div className="animate-rise space-y-5">
      {!report.narrative_available && <Notice text={t('report.narrativeUnavailable')} />}
      {report.saved === false && <Notice text={t('report.notSaved')} />}
      <Card>
        <div className="flex flex-col-reverse items-center gap-6 sm:flex-row sm:justify-between sm:gap-10">
          <div className="min-w-0 self-stretch sm:self-auto">
            <RiskBadge level={report.risk_level} />
            <Heading className="mt-3 text-[26px] leading-tight font-bold tracking-tight text-balance sm:text-[30px]">
              {t(headlineKey)}
            </Heading>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-text-secondary">
              {t('report.summary')}
            </p>
          </div>
          <ScoreRing score={report.risk_score} level={report.risk_level} />
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-5 lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-[13px] text-text-muted">{fact.label}</dt>
              <dd className="mt-0.5 text-[15px] font-semibold break-words tabular-nums first-letter:uppercase">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-5">
        <div className="min-w-0 space-y-5 lg:col-span-3">
          <Card title={t('report.card.assessment.title')}>
            <p className="text-[15px] leading-[1.7] text-text-secondary">
              {report.final_assessment}
            </p>
          </Card>

          <Card title={t('report.card.actions.title')}>
            {report.recommended_actions.length === 0 ? (
              <Empty text={t(report.narrative_available ? 'report.card.actions.empty' : 'report.card.actions.unavailable')} />
            ) : (
              <ol className="space-y-3.5">
                {report.recommended_actions.map((action, idx) => (
                  <li key={idx} className="flex gap-3 text-[15px] leading-relaxed">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                      {idx + 1}
                    </span>
                    <span className="min-w-0">{action}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Card
            title={t('report.card.factors.title')}
            aside={`${report.suspicious_factors.length} ${t(
              report.suspicious_factors.length === 1
                ? 'report.stat.signal'
                : 'report.stat.signals',
            )}`}
          >
            {report.suspicious_factors.length === 0 ? (
              <Empty text={t('report.card.factors.empty')} />
            ) : (
              <ul className="space-y-3">
                {report.suspicious_factors.map((factor) => (
                  <li key={factor} className="flex gap-3 text-[15px] leading-relaxed">
                    <span
                      aria-hidden="true"
                      className={cn('mt-2 size-2 shrink-0 rounded-full', c.bgSolid)}
                    />
                    <span className="min-w-0">{factor}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t('report.card.policy.title')}>
            {report.policy_references.length === 0 ? (
              <Empty text={t('report.card.policy.empty')} />
            ) : (
              <div className="space-y-5">
                {report.policy_references.map((ref, idx) => (
                  <PolicyItem key={idx} reference={ref} />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

function Notice({ text }: { text: string }) {
  return (
    <p role="status" className="flex gap-3 rounded-2xl bg-risk-medium-soft p-5 text-[15px] leading-relaxed">
      <Icon name="alert" className="mt-0.5 text-risk-medium" />
      <span className="min-w-0">{text}</span>
    </p>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="text-[15px] text-text-muted">{text}</p>
}

function PolicyItem({ reference }: { reference: string }) {
  const t = useT()
  const { source, body } = parsePolicyReference(reference)
  const [expanded, setExpanded] = useState(false)

  return (
    <div>
      <span className="inline-block rounded-md bg-sunken px-2 py-0.5 text-xs font-semibold text-text-secondary">
        {source ?? t('report.card.policy.fallback')}
      </span>
      <p
        className={cn(
          'mt-2 text-sm leading-relaxed text-text-secondary',
          !expanded && 'line-clamp-3',
        )}
      >
        {body}
      </p>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="mt-1.5 text-[13px] font-semibold text-accent transition-colors hover:text-accent-strong"
      >
        {expanded ? t('report.policy.showLess') : t('report.policy.showMore')}
      </button>
    </div>
  )
}
