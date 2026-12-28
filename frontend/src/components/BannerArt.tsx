import type { ReactNode } from 'react'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const SPARK = '#ffb84d'

/** One picture per page: what that page does to a set of transactions. */
const ART = {
  // A field of transactions with one that stands out.
  investigate: (
    <>
      {range(40).map((i) => {
        const col = i % 8
        const row = Math.floor(i / 8)
        if (col === 5 && row === 2) return null
        return <circle key={i} cx={60 + col * 48} cy={26 + row * 46} r="9" opacity={0.08 + col * 0.035} />
      })}
      <circle cx="300" cy="118" r="19" fill={SPARK} />
      <circle cx="300" cy="118" r="33" fill="none" stroke="#fff" strokeWidth="6" />
      <path d="m325 143 26 26" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
    </>
  ),
  // Ranked bars, the riskiest on top.
  watchlist: (
    <>
      {[300, 236, 184, 140, 100].map((w, i) => (
        <rect key={w} x={420 - w} y={26 + i * 38} width={w + 20} height="20" rx="10" opacity={0.34 - i * 0.055} />
      ))}
      <circle cx="130" cy="36" r="19" fill={SPARK} />
    </>
  ),
  // Scores on either side of a threshold.
  evaluate: (
    <>
      {[40, 66, 96, 74, 50, 84, 128, 164].map((h, i) => (
        <rect key={i} x={92 + i * 40} y={228 - h} width="22" height={h + 12} rx="11" opacity={i > 5 ? 0.4 : 0.16} />
      ))}
      <path d="M322 26v202" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 14" />
      <circle cx="322" cy="38" r="17" fill={SPARK} />
    </>
  ),
  // Past reports along a line, the newest at the end.
  history: (
    <>
      <path d="M90 186c70 0 60-66 126-66s58-62 136-62" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity="0.3" />
      <circle cx="90" cy="186" r="13" opacity="0.5" />
      <circle cx="216" cy="120" r="13" opacity="0.7" />
      <circle cx="354" cy="58" r="21" fill={SPARK} />
    </>
  ),
} satisfies Record<string, ReactNode>

export type BannerArtName = keyof typeof ART

export function BannerArt({ name, className }: { name: BannerArtName; className?: string }) {
  return (
    <svg viewBox="0 0 420 228" fill="#fff" aria-hidden="true" className={className}>
      {ART[name]}
    </svg>
  )
}
