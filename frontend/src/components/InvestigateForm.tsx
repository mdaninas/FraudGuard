import { ArrowRight, Loader2, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useT } from '../providers/AppProviders'
import type { TKey } from '../lib/i18n'
import { cn } from '../lib/utils'

const SAMPLES: { id: string; key: TKey }[] = [
  { id: '1000028', key: 'form.sample.highFraud' },
  { id: '1000205', key: 'form.sample.highNotFraud' },
  { id: '1000015', key: 'form.sample.medium' },
  { id: '1000001', key: 'form.sample.lowClean' },
  { id: '1000033', key: 'form.sample.lowFraud' },
]

interface Props {
  defaultValue?: string
  onSubmit: (id: string) => void
  isLoading?: boolean
}

export function InvestigateForm({ defaultValue = '', onSubmit, isLoading }: Props) {
  const t = useT()
  const [value, setValue] = useState(defaultValue)
  const lastDefaultRef = useRef(defaultValue)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (defaultValue !== lastDefaultRef.current) {
      lastDefaultRef.current = defaultValue
      if (defaultValue) setValue(defaultValue)
    }
  }, [defaultValue])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/') return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable === true
      if (isEditable) return
      e.preventDefault()
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const submit = (id: string) => {
    const trimmed = id.trim()
    if (!trimmed) return
    setValue(trimmed)
    onSubmit(trimmed)
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(value)
        }}
        className="flex items-center gap-2 rounded-md border border-border bg-base px-3 py-2 transition-colors focus-within:border-accent"
      >
        <Search className="size-4 text-text-muted" strokeWidth={2} />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t('form.placeholder')}
          className="flex-1 bg-transparent font-mono text-[15px] placeholder:text-text-muted focus:outline-none"
          disabled={isLoading}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className={cn(
            'flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-sm font-semibold text-white transition-colors',
            'hover:bg-accent-bright disabled:cursor-not-allowed disabled:bg-border disabled:text-text-muted',
          )}
        >
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>{t('form.processing')}</span>
            </>
          ) : (
            <>
              <span>{t('form.investigate')}</span>
              <ArrowRight className="size-4" strokeWidth={2.5} />
            </>
          )}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] uppercase tracking-[0.16em] text-text-muted">
          {t('form.trySample')}
        </span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isLoading}
            onClick={() => submit(sample.id)}
            className="flex items-center gap-1.5 rounded-md border border-border bg-base px-2 py-1 text-[12px] text-text-secondary transition-colors hover:border-accent/40 hover:text-text-primary disabled:opacity-50"
          >
            <span className="font-mono text-accent">{sample.id}</span>
            <span className="text-text-muted">·</span>
            <span>{t(sample.key)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
