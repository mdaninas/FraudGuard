import { cn } from '../lib/utils'

interface Props {
  num: string
  title: string
  kicker?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const TITLE_SIZE = {
  sm: 'text-[16px]',
  md: 'text-[18px]',
  lg: 'text-[22px]',
}

export function SectionLabel({ num, title, kicker, size = 'md', className }: Props) {
  return (
    <div
      className={cn(
        'flex items-baseline gap-3 border-t-[1.5px] border-text-primary pt-2.5 mb-3',
        className,
      )}
    >
      <span className="font-mono text-[11px] font-bold tracking-wider">{num}</span>
      <span
        className={cn(
          'font-display font-bold tracking-tight',
          TITLE_SIZE[size],
        )}
      >
        {title}
      </span>
      {kicker && (
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
          {kicker}
        </span>
      )}
    </div>
  )
}
