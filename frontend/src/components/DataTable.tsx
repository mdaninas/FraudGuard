import type { ReactNode } from 'react'

import { cn } from '../lib/utils'

interface Props {
  columns: { label: string; className?: string }[]
  children: ReactNode
}

export function DataTable({ columns, children }: Props) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
      <table className="w-full text-left text-sm">
        <thead className="text-[13px] text-text-muted">
          <tr>
            {columns.map((col, i) => (
              <th key={i} className={cn('px-5 py-3.5 font-medium whitespace-nowrap', col.className)}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border border-t border-border">{children}</tbody>
      </table>
    </div>
  )
}
