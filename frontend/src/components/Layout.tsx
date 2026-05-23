import { Activity, BarChart3, History, ShieldCheck } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'

import { useT } from '../providers/AppProviders'
import { cn } from '../lib/utils'
import { LanguageToggle } from './LanguageToggle'
import { ThemeToggle } from './ThemeToggle'

export function Layout() {
  const t = useT()

  const navItems = [
    { to: '/', label: t('nav.investigate'), icon: ShieldCheck },
    { to: '/suspicious', label: t('nav.watchlist'), icon: Activity },
    { to: '/evaluate', label: t('nav.evaluation'), icon: BarChart3 },
    { to: '/history', label: t('nav.history'), icon: History },
  ]

  return (
    <div className="min-h-full bg-base">
      <header className="border-b border-border bg-base/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
          <NavLink to="/" className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-md border border-border bg-elevated text-accent">
              <ShieldCheck className="size-4.5" strokeWidth={2.25} />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-[15px] font-semibold tracking-tight text-text-primary">
                FraudGuard
              </span>
              <span className="text-[11px] uppercase tracking-[0.16em] text-text-muted">
                {t('layout.tagline')}
              </span>
            </div>
          </NavLink>

          <nav className="flex items-center gap-0.5 rounded-md border border-border bg-surface p-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2 rounded-sm px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-elevated text-text-primary'
                      : 'text-text-secondary hover:text-text-primary',
                  )
                }
              >
                <Icon className="size-4" strokeWidth={2} />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-base">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 text-xs text-text-muted">
          <span>{t('layout.footer')}</span>
          <span className="font-mono">v0.1.0</span>
        </div>
      </footer>
    </div>
  )
}
