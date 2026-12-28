interface Props {
  title: string
  description: string
}

export function PageHeader({ title, description }: Props) {
  return (
    <div>
      <h1 className="text-[28px] leading-tight font-bold tracking-tight text-balance sm:text-[34px]">
        {title}
      </h1>
      <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-text-secondary">
        {description}
      </p>
    </div>
  )
}
