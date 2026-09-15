import { NavLink, Outlet } from 'react-router-dom'

import { useT } from '../providers/AppContext'
import { cn } from '../lib/utils'
import { LanguageToggle } from './LanguageToggle'
import { ThemeToggle } from './ThemeToggle'

const NAV_ITEMS = [
  { to: '/', key: 'nav.investigate', short: 'INVESTIGATE' },
  { to: '/suspicious', key: 'nav.watchlist', short: 'WATCHLIST' },
  { to: '/evaluate', key: 'nav.evaluation', short: 'EVALUATION' },
  { to: '/history', key: 'nav.history', short: 'HISTORY' },
] as const

function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function Layout() {
  const t = useT()

  return (
    <div className="flex min-h-full flex-col bg-base">
      {/* Masthead — black bar, mono nav, orange accent dot on logo */}
      <header className="bg-text-primary text-inverse">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-8 py-3.5">
          <NavLink to="/" className="flex items-baseline gap-5 min-w-0">
            <span className="font-display text-[22px] font-extrabold -tracking-[0.02em] whitespace-nowrap">
              FRAUDGUARD<span className="text-accent">.</span>
            </span>
          </NavLink>

          <nav className="hidden md:flex items-center gap-5 font-mono text-[11px] tracking-[0.14em]">
            {NAV_ITEMS.map(({ to, short }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'whitespace-nowrap transition-opacity',
                    isActive ? 'text-accent font-bold' : 'opacity-80 hover:opacity-100',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="mr-1">→</span>}
                    {short}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        {/* Mobile nav row */}
        <nav className="flex md:hidden border-t border-base/20 font-mono text-[10px] tracking-[0.14em]">
          {NAV_ITEMS.map(({ to, short }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn('flex-1 text-center py-2', isActive ? 'text-accent font-bold' : 'opacity-80')
              }
            >
              {short}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-8 py-8">
        <Outlet />
      </main>

      {/* Footer — black bar, mono uppercase */}
      <footer className="bg-text-primary text-inverse">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-8 py-2 font-mono text-[10px] tracking-[0.16em]">
          <span>{t('layout.footer')}</span>
          <span className="font-mono opacity-70">{today()}</span>
        </div>
      </footer>
    </div>
  )
}
