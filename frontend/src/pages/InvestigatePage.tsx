import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { InvestigateForm } from '../components/InvestigateForm'
import { InvestigationReport } from '../components/InvestigationReport'
import { PageHeader } from '../components/PageHeader'
import { api, ApiError } from '../lib/api'
import { describeError } from '../lib/errors'
import type { InvestigationReport as Report } from '../lib/types'
import type { Lang } from '../lib/i18n'
import { cn } from '../lib/utils'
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
    <div className="space-y-8">
      <PageHeader
        title={t('investigate.title')}
        description={t('investigate.description')}
        art="investigate"
      >
        <InvestigateForm
          onSubmit={handleSubmit}
          isLoading={mutation.isPending}
          defaultValue={lastQueried ?? ''}
        />
      </PageHeader>

      {mutation.isPending && <LoadingState id={lastQueried} />}
      {mutation.isError && <ErrorState error={mutation.error} id={lastQueried} />}
      {mutation.isSuccess && !mutation.isPending && <InvestigationReport report={mutation.data} />}
      {!mutation.isPending && !mutation.data && !mutation.error && <EmptyState />}
    </div>
  )
}

const STEPS = [
  'investigate.step.lookup',
  'investigate.step.score',
  'investigate.step.retrieve',
  'investigate.step.generate',
  'investigate.step.compose',
] as const

/** The run drawn as one line; the last stop is the finished case file. */
function Steps({ active = false }: { active?: boolean }) {
  const t = useT()
  return (
    <ol className="grid sm:grid-cols-5">
      {STEPS.map((key, i) => {
        const last = i === STEPS.length - 1
        return (
          <li key={key} className="relative flex gap-4 pb-5 last:pb-0 sm:block sm:pr-4 sm:pb-0">
            {!last && (
              <span
                aria-hidden="true"
                className="absolute top-2 left-[7px] h-full w-0.5 bg-border sm:top-[7px] sm:left-2 sm:h-0.5 sm:w-full"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'relative mt-0.5 block size-4 shrink-0 rounded-full sm:mt-0',
                last ? 'bg-spark' : 'bg-accent',
                active && 'animate-pulse',
              )}
              style={active ? { animationDelay: `${i * 200}ms` } : undefined}
            />
            <span className="block text-sm leading-snug font-medium text-text-secondary sm:mt-3">
              {t(key)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function EmptyState() {
  const t = useT()
  return (
    <div className="px-1 sm:px-10">
      <p className="mb-6 text-[15px] text-text-secondary">{t('investigate.empty')}</p>
      <Steps />
    </div>
  )
}

function LoadingState({ id }: { id: string | null }) {
  const t = useT()
  return (
    <Card>
      <p role="status" className="mb-5 flex items-center gap-2.5 text-[15px] font-semibold">
        <Icon name="spinner" className="text-accent" />
        <span>
          {t('investigate.loadingPrefix')} <span className="tabular-nums">{id ?? '—'}</span>
        </span>
      </p>
      <Steps active />
    </Card>
  )
}

function ErrorState({ error, id }: { error: ApiError; id: string | null }) {
  const t = useT()
  const isNotFound = error.status === 404
  return (
    <div role="alert" className="flex gap-4 rounded-2xl bg-risk-high-soft p-5 sm:p-6">
      <Icon name="alert" className="mt-0.5 text-risk-high" />
      <div className="min-w-0">
        <h2 className="text-base font-semibold">
          {t(isNotFound ? 'investigate.errorNotFound' : 'investigate.errorGeneric')}
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed break-words text-text-secondary">
          {isNotFound
            ? `${t('investigate.errorNotFoundDetail')} ${id ?? ''}.`
            : describeError(error, t)}
        </p>
      </div>
    </div>
  )
}
