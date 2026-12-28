import { ChartColumn, Eye, History, Search, ShieldCheck } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'

import { useT } from '../providers/AppContext'
import { cn } from '../lib/utils'
import { LanguageToggle } from './LanguageToggle'
import { ThemeToggle } from './ThemeToggle'

const NAV_ITEMS = [
  { to: '/', key: 'nav.investigate', Icon: Search },
  { to: '/suspicious', key: 'nav.watchlist', Icon: Eye },
  { to: '/evaluate', key: 'nav.evaluation', Icon: ChartColumn },
  { to: '/history', key: 'nav.history', Icon: History },
] as const

export function Layout() {
  const t = useT()

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
          <NavLink to="/" className="flex h-16 items-center gap-2.5 rounded-lg">
            <span className="grid size-8 place-items-center rounded-[10px] bg-accent text-on-accent">
              <ShieldCheck className="size-[18px]" strokeWidth={2.25} />
            </span>
            <span className="text-[17px] font-bold tracking-tight">FraudGuard</span>
          </NavLink>

          <nav className="order-last -mx-1 flex w-full gap-1 pb-2.5 md:order-none md:mx-0 md:w-auto md:pb-0">
            {NAV_ITEMS.map(({ to, key, Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-center text-[11px] leading-tight font-medium transition-colors',
                    'md:flex-none md:flex-row md:gap-2 md:px-3.5 md:py-2 md:text-sm md:whitespace-nowrap',
                    isActive
                      ? 'bg-accent-soft text-accent'
                      : 'text-text-muted hover:bg-sunken hover:text-text-primary',
                  )
                }
              >
                <Icon className="size-4 shrink-0" strokeWidth={2} />
                {t(key)}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-8 text-[13px] text-text-muted sm:px-6">
        {t('layout.footer')}
      </footer>
    </div>
  )
}
