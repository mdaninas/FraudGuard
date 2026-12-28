import type { ReactNode } from 'react'

import { cn } from '../lib/utils'

interface Props {
  title?: string
  aside?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, aside, className, children }: Props) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6',
        className,
      )}
    >
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {aside && <span className="text-[13px] text-text-muted">{aside}</span>}
        </div>
      )}
      {children}
    </section>
  )
}
