import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  CircleAlert,
  Database,
  FileCheck,
  Gauge,
  Loader2,
  PenLine,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Card } from '../components/Card'
import { InvestigateForm } from '../components/InvestigateForm'
import { InvestigationReport } from '../components/InvestigationReport'
import { PageHeader } from '../components/PageHeader'
import { api, ApiError } from '../lib/api'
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
      <PageHeader title={t('investigate.title')} description={t('investigate.description')} />

      <InvestigateForm
        onSubmit={handleSubmit}
        isLoading={mutation.isPending}
        defaultValue={lastQueried ?? ''}
      />

      {mutation.isPending && <LoadingState id={lastQueried} />}
      {mutation.isError && <ErrorState error={mutation.error} id={lastQueried} />}
      {mutation.isSuccess && !mutation.isPending && <InvestigationReport report={mutation.data} />}
      {!mutation.isPending && !mutation.data && !mutation.error && <EmptyState />}
    </div>
  )
}

const STEPS = [
  { key: 'investigate.step.lookup', Icon: Database },
  { key: 'investigate.step.score', Icon: Gauge },
  { key: 'investigate.step.retrieve', Icon: BookOpen },
  { key: 'investigate.step.generate', Icon: PenLine },
  { key: 'investigate.step.compose', Icon: FileCheck },
] as const

function Steps({ active = false }: { active?: boolean }) {
  const t = useT()
  return (
    <ol className="grid gap-x-4 gap-y-3 sm:grid-cols-5">
      {STEPS.map(({ key, Icon }, i) => (
        <li
          key={key}
          className={cn('flex items-center gap-3 sm:flex-col sm:items-start', active && 'animate-pulse')}
          style={active ? { animationDelay: `${i * 200}ms` } : undefined}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon className="size-[18px]" strokeWidth={2} />
          </span>
          <span className="text-sm leading-snug font-medium text-text-secondary">{t(key)}</span>
        </li>
      ))}
    </ol>
  )
}

function EmptyState() {
  const t = useT()
  return (
    <Card>
      <p className="mb-5 text-[15px] text-text-secondary">{t('investigate.empty')}</p>
      <Steps />
    </Card>
  )
}

function LoadingState({ id }: { id: string | null }) {
  const t = useT()
  return (
    <Card>
      <p role="status" className="mb-5 flex items-center gap-2.5 text-[15px] font-semibold">
        <Loader2 className="size-4 animate-spin text-accent" />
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
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-risk-high" strokeWidth={2} />
      <div className="min-w-0">
        <h2 className="text-base font-semibold">
          {t(isNotFound ? 'investigate.errorNotFound' : 'investigate.errorGeneric')}
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed break-words text-text-secondary">
          {isNotFound
            ? `${t('investigate.errorNotFoundDetail')} ${id ?? ''}.`
            : `${error.message}${error.status ? ` (${error.status})` : ''}`}
        </p>
      </div>
    </div>
  )
}
