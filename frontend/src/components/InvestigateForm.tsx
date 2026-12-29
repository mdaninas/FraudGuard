import { useEffect, useRef, useState } from 'react'

import { useT } from '../providers/AppContext'
import type { TKey } from '../lib/i18n'
import { Icon } from './Icon'

const SAMPLES: { id: string; key: TKey; dot: string }[] = [
  { id: '1000028', key: 'form.sample.highFraud', dot: 'bg-[#ff8f8f]' },
  { id: '1000205', key: 'form.sample.highNotFraud', dot: 'bg-[#ff8f8f]' },
  { id: '1000443', key: 'form.sample.medium', dot: 'bg-[#ffb84d]' },
  { id: '1000001', key: 'form.sample.lowClean', dot: 'bg-[#7fe3b0]' },
  { id: '1000431', key: 'form.sample.lowFraud', dot: 'bg-[#7fe3b0]' },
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
        className="flex flex-col overflow-hidden rounded-2xl bg-surface text-text-primary focus-within:ring-4 focus-within:ring-white/35 sm:flex-row"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 px-5">
          <Icon name="search" className="size-6" />
          <input
            ref={inputRef}
            type="text"
            aria-label={t('form.placeholder')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('form.placeholder')}
            className="h-16 min-w-0 flex-1 bg-transparent text-lg font-medium tabular-nums placeholder:text-text-muted focus:outline-none"
            disabled={isLoading}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className="flex h-16 items-center justify-center gap-3 bg-[#ffb84d] px-8 text-base font-bold text-[#17181c] transition-colors hover:bg-[#ffc974] disabled:cursor-not-allowed disabled:text-[#17181c]/60"
        >
          {isLoading && <Icon name="spinner" />}
          {t(isLoading ? 'form.processing' : 'form.investigate')}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <span className="text-sm text-white/75">{t('form.trySample')}</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isLoading}
            onClick={() => submit(sample.id)}
            className="group flex items-center gap-2 text-sm focus-visible:outline-white disabled:opacity-50"
          >
            <span aria-hidden="true" className={`size-2 rounded-full ${sample.dot}`} />
            <span className="font-semibold underline decoration-white/40 decoration-2 underline-offset-4 group-hover:decoration-white">{sample.id}</span>
            <span className="text-white/75">{t(sample.key)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
