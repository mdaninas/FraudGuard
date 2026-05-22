import { AlertTriangle } from 'lucide-react'
import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

import { useT } from '../providers/AppProviders'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error?: Error
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return <FallbackUI error={this.state.error} />
    }
    return this.props.children
  }
}

function FallbackUI({ error }: { error?: Error }) {
  const t = useT()
  return (
    <div className="grid min-h-screen place-items-center bg-base p-6">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-6">
        <div className="flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-md border border-risk-high/40 bg-risk-high-soft text-risk-high">
            <AlertTriangle className="size-5" strokeWidth={2} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-text-primary">
              {t('error.boundary.title')}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">{t('error.boundary.body')}</p>
            {error?.message && (
              <pre className="mt-3 max-h-32 overflow-auto rounded-md border border-border bg-base px-3 py-2 font-mono text-[12px] text-text-muted">
                {error.message}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center rounded-md bg-accent px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-accent-bright"
            >
              {t('error.boundary.reload')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
