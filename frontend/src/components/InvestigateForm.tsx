import { Loader2, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useT } from '../providers/AppContext'
import type { TKey } from '../lib/i18n'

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
  const [lastDefault, setLastDefault] = useState(defaultValue)
  const inputRef = useRef<HTMLInputElement>(null)

  if (defaultValue !== lastDefault) {
    setLastDefault(defaultValue)
    setValue(defaultValue)
  }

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
    if (!trimmed || isLoading) return
    setValue(trimmed)
    onSubmit(trimmed)
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(value)
        }}
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-2 shadow-card transition-colors focus-within:border-accent sm:flex-row"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
          <Search className="size-5 shrink-0 text-text-muted" strokeWidth={2} />
          <input
            ref={inputRef}
            type="text"
            aria-label={t('form.placeholder')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('form.placeholder')}
            className="h-12 min-w-0 flex-1 bg-transparent text-base tabular-nums placeholder:text-text-muted focus:outline-none"
            disabled={isLoading}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-accent px-6 text-[15px] font-semibold text-on-accent transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:bg-sunken disabled:text-text-muted"
        >
          {isLoading && <Loader2 className="size-4 animate-spin" />}
          {t(isLoading ? 'form.processing' : 'form.investigate')}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] text-text-muted">{t('form.trySample')}</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isLoading}
            onClick={() => submit(sample.id)}
            className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] transition-colors hover:border-accent hover:bg-accent-soft disabled:opacity-50"
          >
            <span className="font-semibold tabular-nums">{sample.id}</span>
            <span className="text-text-muted">{t(sample.key)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
