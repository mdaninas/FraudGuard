import { Icon } from './Icon'

export function LoadingLine({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-3 py-6 text-[15px] text-text-secondary">
      <Icon name="spinner" className="text-accent" />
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
      <Icon name="alert" className="mt-0.5 text-risk-high" />
      <span className="min-w-0 break-words">{text}</span>
    </p>
  )
}
