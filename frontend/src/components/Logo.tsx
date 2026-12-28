/** An F whose middle bar is one flagged point. Keep in sync with public/favicon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#2f5be0" />
      <path
        d="M10.5 24V9.5H22"
        fill="none"
        stroke="#fff"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19.5" cy="17.3" r="3.3" fill="#ffb84d" />
    </svg>
  )
}
