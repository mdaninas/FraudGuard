import { cn } from '../lib/utils'

/** Drawn to match the logo: thick round strokes plus one amber point. */
const ICONS = {
  search: { d: 'M15.8 15.8 20 20M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z', dot: [10.5, 10.5] },
  watch: { d: 'M4 6h8M4 12h16M4 18h16', dot: [18, 6] },
  evaluate: { d: 'M4 4v16h16M9 15l4-4', dot: [17.5, 6.5] },
  history: { d: 'M12 4a8 8 0 1 0 8 8M12 8.5V12l2.5 2', dot: [18.5, 5.5] },
  go: { d: 'M3 12h11M9.5 7l5 5-5 5', dot: [20, 12] },
  back: { d: 'M20 12H5M10 7l-5 5 5 5' },
  alert: { d: 'M12 4v9', dot: [12, 19] },
  spinner: { d: 'M12 4a8 8 0 1 0 8 8', dot: [17.7, 6.3] },
  light: { d: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2v.5M12 21.5v.5M2 12h.5M21.5 12h.5' },
  dark: { d: 'M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10Z' },
  system: { d: 'M4 5h16v11H4zM9 20h6' },
} as const satisfies Record<string, { d: string; dot?: readonly [number, number] }>

export type IconName = keyof typeof ICONS

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const icon: { d: string; dot?: readonly [number, number] } = ICONS[name]
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn('size-5 shrink-0', name === 'spinner' && 'animate-spin', className)}
    >
      <path
        d={icon.d}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {icon.dot && <circle cx={icon.dot[0]} cy={icon.dot[1]} r="2.4" className="fill-spark" />}
    </svg>
  )
}
