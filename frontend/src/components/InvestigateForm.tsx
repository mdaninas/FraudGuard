import { Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useT } from '../providers/AppContext'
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
        className="flex flex-col sm:flex-row items-stretch"
      >
        <div className="min-w-0 flex-1 flex items-center gap-3 border-[1.5px] border-text-primary sm:border-r-0 bg-surface px-4 py-3">
          <span className="font-mono text-[11px] tracking-[0.14em] text-text-muted whitespace-nowrap">
            TXN&nbsp;ID
          </span>
          <input
            ref={inputRef}
            type="text"
            aria-label={t('form.placeholder')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('form.placeholder')}
            className="min-w-0 flex-1 bg-transparent font-mono text-[16px] placeholder:text-text-faint focus:outline-none"
            disabled={isLoading}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className={cn(
            'flex items-center justify-center gap-2 bg-text-primary text-inverse px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.18em] transition-opacity',
            'hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed',
          )}
        >
          {isLoading ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>{t('form.processing')}</span>
            </>
          ) : (
            <>
              <span>{t('form.investigate')}</span>
              <span>→</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
          {t('form.trySample')}
        </span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isLoading}
            onClick={() => submit(sample.id)}
            className="group flex items-baseline gap-1.5 text-[12px] text-text-secondary transition-colors hover:text-text-primary disabled:opacity-40"
          >
            <span className="font-mono text-accent font-bold">{sample.id}</span>
            <span className="text-text-muted">·</span>
            <span className="underline decoration-text-faint decoration-1 underline-offset-2 group-hover:decoration-text-primary">
              {t(sample.key)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
