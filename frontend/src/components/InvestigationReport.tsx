import { useState } from 'react'

import type { InvestigationReport as Report } from '../lib/types'
import { useT } from '../providers/AppContext'
import type { TKey } from '../lib/i18n'
import { cn, parsePolicyReference, riskColor } from '../lib/utils'
import { RiskBadge } from './RiskBadge'
import { ScoreRing } from './ScoreRing'
import { SectionLabel } from './SectionLabel'

interface Props {
  report: Report
}

export function InvestigationReport({ report }: Props) {
  const t = useT()
  const c = riskColor(report.risk_level)

  const headlineKey: TKey = report.flagged
    ? 'report.headlineFlag'
    : report.review_required
      ? 'report.headlineReview'
      : 'report.headlineClear'

  return (
    <div>
      {/* Meta strip */}
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-[1.5px] border-text-primary pb-3 mb-7 font-mono text-[11px] tracking-[0.14em] uppercase">
        <span>CASE FILE №&nbsp;{report.transaction_id.slice(-5).padStart(5, '0')}</span>
        <span className="text-text-secondary">{report.transaction_id}</span>
        <span className="text-text-secondary">{report.flagged_by.toUpperCase().replace(/_/g, ' ')}</span>
      </div>

      {/* Hero: headline + score */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-5 mb-10">
        <div className="lg:col-span-7">
          <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-text-primary mb-3">
            01 / {t('investigate.section').toUpperCase()}
          </div>
          <h1 className="font-display text-[40px] sm:text-[48px] lg:text-[56px] font-extrabold -tracking-[0.035em] leading-[0.98] text-balance">
            {t(headlineKey)}
          </h1>
          <p className="mt-4 max-w-[42rem] text-[14px] leading-[1.55] text-text-secondary">
            {t('report.summary')}
          </p>
          <div className="mt-5">
            <RiskBadge level={report.risk_level} />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-start lg:items-end justify-end">
          <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-text-primary mb-2">
            {t('report.stat.flagged').toUpperCase()} · {report.flagged ? t('report.stat.yes').toUpperCase() : t('report.stat.no').toUpperCase()}
          </div>
          <ScoreRing score={report.risk_score} level={report.risk_level} size="lg" />
          <div className="mt-3 font-mono text-[10px] tracking-[0.14em] uppercase text-text-muted">
            {report.suspicious_factors.length}{' '}
            {t(
              report.suspicious_factors.length === 1
                ? 'report.stat.signal'
                : 'report.stat.signals',
            ).toUpperCase()}
            {' · '}
            {report.review_required ? 'REVIEW REQUIRED' : 'ROUTINE'}
          </div>
        </div>
      </div>

      {/* Body: 12-col grid — narrative (5) · factors (4) · policy + actions (3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-5">
        {/* Narrative — uses the LLM final assessment */}
        <div className="lg:col-span-5 lg:border-r lg:border-text-primary lg:pr-5">
          <SectionLabel
            num="02"
            title={t('report.card.assessment.title')}
            kicker={t('report.card.assessment.subtitle').toUpperCase()}
          />
          <p className="text-[14px] leading-[1.6] text-text-primary">
            {report.final_assessment}
          </p>
        </div>

        {/* Factors */}
        <div className="lg:col-span-4 lg:border-r lg:border-text-primary lg:pr-5">
          <SectionLabel
            num="03"
            title={t('report.card.factors.title')}
            kicker={`${report.suspicious_factors.length} HITS`}
          />
          {report.suspicious_factors.length === 0 ? (
            <p className="text-[13px] text-text-muted">
              {t('report.card.factors.empty')}
            </p>
          ) : (
            <ul>
              {report.suspicious_factors.map((factor, idx) => (
                <li
                  key={factor}
                  className="flex items-start justify-between gap-3 py-2.5 border-b border-border-muted last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-text-muted mb-0.5">
                      F-{String(idx + 1).padStart(2, '0')}
                    </div>
                    <div className="text-[13px] leading-[1.4] text-text-primary">
                      {factor}
                    </div>
                  </div>
                  <span className={cn('font-display text-[22px] font-extrabold -tracking-[0.03em] shrink-0', c.text)}>
                    +
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Policy + Actions */}
        <div className="lg:col-span-3 space-y-7">
          <div>
            <SectionLabel
              num="04"
              title={t('report.card.policy.title')}
              size="sm"
            />
            {report.policy_references.length === 0 ? (
              <p className="text-[13px] text-text-muted">
                {t('report.card.policy.empty')}
              </p>
            ) : (
              <div className="space-y-3.5">
                {report.policy_references.map((ref, idx) => (
                  <PolicyItem key={idx} reference={ref} />
                ))}
              </div>
            )}
          </div>

          <div>
            <SectionLabel
              num="05"
              title={t('report.card.actions.title')}
              size="sm"
            />
            {report.recommended_actions.length === 0 ? (
              <p className="text-[13px] text-text-muted">
                {t('report.card.actions.empty')}
              </p>
            ) : (
              <ol className="space-y-1.5">
                {report.recommended_actions.map((action, idx) => (
                  <li key={idx} className="flex gap-2.5 py-1 text-[12.5px] leading-[1.5]">
                    <span className="font-mono font-bold text-accent shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-text-primary">{action}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function PolicyItem({ reference }: { reference: string }) {
  const t = useT()
  const { source, body } = parsePolicyReference(reference)
  const [expanded, setExpanded] = useState(false)

  return (
    <div>
      <span className="inline-block bg-text-primary text-inverse px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.10em]">
        {source ?? t('report.card.policy.fallback')}
      </span>
      <p
        className={cn(
          'mt-1.5 text-[12.5px] leading-[1.5] text-text-secondary',
          !expanded && 'line-clamp-3',
        )}
      >
        {body}
      </p>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="mt-1 font-mono text-[10px] uppercase tracking-[0.10em] text-accent hover:text-accent-bright transition-colors"
      >
        {expanded ? t('report.policy.showLess') : t('report.policy.showMore')}
      </button>
    </div>
  )
}
