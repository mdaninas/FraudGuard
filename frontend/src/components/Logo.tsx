/**
 * Fingerprint ridges that form an F, with one flagged point.
 * Keep in sync with public/favicon.svg.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#2f5be0" />
      <path
        d="M8 25V15a8 8 0 0 1 8-8h8M13 25v-9.5a3.5 3.5 0 0 1 3.5-3.5H24M18 25v-7"
        fill="none"
        stroke="#fff"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <circle cx="23" cy="18" r="2.5" fill="#ffb84d" />
    </svg>
  )
}
