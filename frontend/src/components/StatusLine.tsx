import { CircleAlert, Loader2 } from 'lucide-react'

export function LoadingLine({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-3 py-6 text-[15px] text-text-secondary">
      <Loader2 className="size-4 animate-spin text-accent" />
      {text}
    </p>
  )
}

export function ErrorLine({ text }: { text: string }) {
  return (
    <p
      role="alert"
      className="flex gap-3 rounded-2xl bg-risk-high-soft p-5 text-[15px] leading-relaxed"
    >
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-risk-high" strokeWidth={2} />
      <span className="min-w-0 break-words">{text}</span>
    </p>
  )
}
