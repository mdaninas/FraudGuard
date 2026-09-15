import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

import { InvestigateForm } from '../components/InvestigateForm'
import { InvestigationReport } from '../components/InvestigationReport'
import { api, ApiError } from '../lib/api'
import type { InvestigationReport as Report } from '../lib/types'
import type { Lang } from '../lib/i18n'
import { useApp, useT } from '../providers/AppContext'

export function InvestigatePage() {
  const t = useT()
  const { lang } = useApp()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const lastAutoTxRef = useRef<string | null>(null)

  const mutation = useMutation<Report, ApiError, { id: string; language: Lang }>({
    mutationFn: ({ id, language }) => api.investigate(id, language),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['investigations'] }) },
  })
  const { mutate } = mutation
  const lastQueried = mutation.variables?.id ?? null

  const handleSubmit = (id: string) => {
    mutate({ id, language: lang })
  }

  useEffect(() => {
    const tx = searchParams.get('tx')?.trim()
    if (!tx || tx === lastAutoTxRef.current) return
    let cancelled = false
    // Wait until subscriptions are attached. React StrictMode replays effects;
    // cancel its first pass before starting a paid request.
    queueMicrotask(() => {
      if (cancelled) return
      lastAutoTxRef.current = tx
      mutate({ id: tx, language: lang })
    })
    return () => { cancelled = true }
  }, [searchParams, lang, mutate])

  return (
    <div className="space-y-10">
      {/* Page header */}
      <div>
        <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-text-primary mb-3">
          01 / NEW INVESTIGATION
        </div>
        <h1 className="font-display text-[44px] sm:text-[56px] lg:text-[68px] font-extrabold -tracking-[0.04em] leading-[0.95] max-w-3xl text-balance">
          {t('investigate.title')}.
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] text-text-secondary leading-[1.5]">
          {t('investigate.description')}
        </p>
      </div>

      <InvestigateForm
        onSubmit={handleSubmit}
        isLoading={mutation.isPending}
        defaultValue={lastQueried ?? ''}
      />

      {mutation.isPending && <LoadingState id={lastQueried} />}
      {mutation.isError && <ErrorState error={mutation.error} id={lastQueried} />}
      {mutation.isSuccess && !mutation.isPending && (
        <div className="border-t-[1.5px] border-text-primary pt-8">
          <InvestigationReport report={mutation.data} />
        </div>
      )}
      {!mutation.isPending && !mutation.data && !mutation.error && <EmptyState />}
    </div>
  )
}

function EmptyState() {
  const t = useT()
  return (
    <div className="border-t-[1.5px] border-text-primary pt-6">
      <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-text-muted">
        {t('investigate.standby')}
      </div>
      <p className="mt-2 text-[14px] text-text-secondary">{t('investigate.empty')}</p>
    </div>
  )
}

function LoadingState({ id }: { id: string | null }) {
  const t = useT()
  const steps = [
    t('investigate.step.lookup'),
    t('investigate.step.score'),
    t('investigate.step.retrieve'),
    t('investigate.step.generate'),
    t('investigate.step.compose'),
  ]
  return (
    <div className="border-t-[1.5px] border-text-primary pt-6 animate-shimmer">
      <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-text-muted mb-4">
        {t('investigate.loadingPrefix')}{' '}
        <span className="text-accent">{id ?? '—'}</span>
      </div>
      <ol className="space-y-0">
        {steps.map((label, i) => (
          <li
            key={label}
            className="flex items-center gap-4 py-2.5 border-b border-border-muted last:border-b-0"
          >
            <span className="font-mono text-[10px] text-text-muted w-7">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span
              className={`size-3.5 border-[1.5px] border-text-primary shrink-0 ${
                i < 2 ? 'bg-text-primary' : i === 2 ? 'bg-accent' : 'bg-transparent'
              }`}
            />
            <span className="text-[13.5px]">{label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function ErrorState({ error, id }: { error: ApiError; id: string | null }) {
  const t = useT()
  const isNotFound = error.status === 404
  return (
    <div className="border-t-[1.5px] border-risk-high pt-4">
      <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-risk-high mb-3">
        ERROR {error.status || '???'} / {isNotFound ? 'TXN NOT FOUND' : 'INVESTIGATION FAILED'}
      </div>
      <h2 className="font-display text-[28px] sm:text-[36px] font-extrabold -tracking-[0.035em] leading-[1.0] max-w-2xl text-balance">
        {isNotFound ? (
          <>
            {t('investigate.errorNotFound')}{' '}
            <span className="bg-risk-high text-white px-2">{id ?? '?'}</span>.
          </>
        ) : (
          t('investigate.errorGeneric')
        )}
      </h2>
      <p className="mt-3 text-[14px] text-text-secondary max-w-2xl">
        {isNotFound
          ? `${t('investigate.errorNotFoundDetail')} ${id ?? ''}.`
          : error.message}
      </p>
    </div>
  )
}
