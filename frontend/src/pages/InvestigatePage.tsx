import { useMutation } from '@tanstack/react-query'
import { AlertCircle, FileSearch, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { InvestigateForm } from '../components/InvestigateForm'
import { InvestigationReport } from '../components/InvestigationReport'
import { api, ApiError } from '../lib/api'
import type { InvestigationReport as Report } from '../lib/types'
import { useT } from '../providers/AppProviders'

export function InvestigatePage() {
  const t = useT()
  const [lastQueried, setLastQueried] = useState<string | null>(null)
  const [searchParams] = useSearchParams()
  const lastAutoTxRef = useRef<string | null>(null)

  const mutation = useMutation<Report, ApiError, string>({
    mutationFn: (id) => api.investigate(id),
  })

  const handleSubmit = (id: string) => {
    setLastQueried(id)
    mutation.mutate(id)
  }

  useEffect(() => {
    const tx = searchParams.get('tx')?.trim()
    if (tx && tx !== lastAutoTxRef.current) {
      lastAutoTxRef.current = tx
      setLastQueried(tx)
      mutation.mutate(tx)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-text-muted">
          {t('investigate.section')}
        </span>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-[34px]">
          {t('investigate.title')}
        </h1>
        <p className="max-w-2xl text-[15px] text-text-secondary">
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
        <InvestigationReport report={mutation.data} />
      )}
      {!mutation.isPending && !mutation.data && !mutation.error && <EmptyState />}
    </div>
  )
}

function EmptyState() {
  const t = useT()
  return (
    <div className="rounded-lg border border-dashed border-border bg-surface px-6 py-12 text-center">
      <div className="mx-auto grid size-10 place-items-center rounded-md border border-border bg-base text-text-muted">
        <FileSearch className="size-4" />
      </div>
      <p className="mt-3 text-sm text-text-secondary">{t('investigate.empty')}</p>
    </div>
  )
}

function LoadingState({ id }: { id: string | null }) {
  const t = useT()
  return (
    <div className="rounded-lg border border-border bg-surface p-6 animate-shimmer">
      <div className="flex items-center gap-3 text-sm text-text-secondary">
        <Loader2 className="size-4 animate-spin text-accent" />
        <span>
          {t('investigate.loadingPrefix')}{' '}
          <span className="font-mono text-accent">{id ?? '...'}</span>{' '}
          {t('investigate.loadingSuffix')}
        </span>
      </div>
      <div className="mt-5 grid gap-2.5">
        <div className="h-2.5 w-2/3 rounded-full bg-elevated" />
        <div className="h-2.5 w-5/6 rounded-full bg-elevated" />
        <div className="h-2.5 w-1/2 rounded-full bg-elevated" />
      </div>
    </div>
  )
}

function ErrorState({ error, id }: { error: ApiError; id: string | null }) {
  const t = useT()
  const isNotFound = error.status === 404
  return (
    <div className="rounded-lg border border-risk-high/40 bg-risk-high-soft p-5">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-risk-high" />
        <div>
          <p className="text-sm font-semibold text-risk-high">
            {isNotFound ? t('investigate.errorNotFound') : t('investigate.errorGeneric')}
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {isNotFound
              ? `${t('investigate.errorNotFoundDetail')} ${id ?? ''}.`
              : error.message}
          </p>
        </div>
      </div>
    </div>
  )
}
