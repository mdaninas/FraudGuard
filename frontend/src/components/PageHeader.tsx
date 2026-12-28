import type { ReactNode } from 'react'

import { BannerArt } from './BannerArt'
import type { BannerArtName } from './BannerArt'

interface Props {
  title: string
  description: string
  art: BannerArtName
  children?: ReactNode
}

export function PageHeader({ title, description, art, children }: Props) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-banner px-5 py-8 text-white sm:px-10 sm:py-11">
      <BannerArt
        name={art}
        className="absolute top-0 right-0 hidden h-[228px] w-[420px] lg:block"
      />
      <div className="relative">
        <h1 className="max-w-xl text-[30px] leading-[1.12] font-bold tracking-tight text-balance sm:text-[40px]">
          {title}
        </h1>
        <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/85">{description}</p>
        {children && <div className="mt-8">{children}</div>}
      </div>
    </div>
  )
}
