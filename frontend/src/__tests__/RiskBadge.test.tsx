import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { RiskBadge } from '../components/RiskBadge'
import { AppProviders } from '../providers/AppProviders'

function renderWithProviders(ui: React.ReactElement) {
  return render(<AppProviders>{ui}</AppProviders>)
}

describe('RiskBadge', () => {
  it('renders the Low level text in English', () => {
    renderWithProviders(<RiskBadge level="Low" />)
    expect(screen.getByText(/Low/)).toBeInTheDocument()
    expect(screen.getByText(/risk/)).toBeInTheDocument()
  })

  it('renders High level', () => {
    renderWithProviders(<RiskBadge level="High" />)
    expect(screen.getByText(/High/)).toBeInTheDocument()
  })

  it('adds animate-pulse class when flagged', () => {
    const { container } = renderWithProviders(<RiskBadge level="High" flagged />)
    const dot = container.querySelector('.animate-pulse')
    expect(dot).not.toBeNull()
  })

  it('does not add animate-pulse when not flagged', () => {
    const { container } = renderWithProviders(<RiskBadge level="Low" />)
    const dot = container.querySelector('.animate-pulse')
    expect(dot).toBeNull()
  })
})
