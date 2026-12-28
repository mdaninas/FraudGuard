import { NavLink, Outlet } from 'react-router-dom'

import { useT } from '../providers/AppContext'
import { cn } from '../lib/utils'
import { Icon } from './Icon'
import { LanguageToggle } from './LanguageToggle'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'

const NAV_ITEMS = [
  { to: '/', key: 'nav.investigate', icon: 'search' },
  { to: '/suspicious', key: 'nav.watchlist', icon: 'watch' },
  { to: '/evaluate', key: 'nav.evaluation', icon: 'evaluate' },
  { to: '/history', key: 'nav.history', icon: 'history' },
] as const

export function Layout() {
  const t = useT()

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
          <NavLink to="/" className="flex h-16 items-center gap-2.5 rounded-lg">
            <Logo className="size-9" />
            <span className="text-[17px] font-bold tracking-tight">FraudGuard</span>
          </NavLink>

          <nav className="order-last -mx-1 flex w-full gap-1 pb-2.5 lg:order-none lg:mx-0 lg:w-auto lg:pb-0">
            {NAV_ITEMS.map(({ to, key, icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-1 flex-col items-center gap-1 border-b-[3px] px-1 py-1.5 text-center text-[11px] leading-tight font-medium transition-colors',
                    'lg:flex-none lg:flex-row lg:gap-2 lg:h-16 lg:px-3 lg:py-0 lg:pt-[3px] lg:text-sm lg:whitespace-nowrap',
                    isActive
                      ? 'border-spark text-text-primary'
                      : 'border-transparent text-text-muted hover:text-text-primary',
                  )
                }
              >
                <Icon name={icon} />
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
