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

  it('applies the level-specific solid background class', () => {
    const { container: high } = renderWithProviders(<RiskBadge level="High" />)
    expect(high.querySelector('.bg-risk-high')).not.toBeNull()

    const { container: low } = renderWithProviders(<RiskBadge level="Low" />)
    expect(low.querySelector('.bg-risk-low')).not.toBeNull()
  })

  it('accepts a custom className', () => {
    const { container } = renderWithProviders(
      <RiskBadge level="Medium" className="custom-class" />,
    )
    expect(container.querySelector('.custom-class')).not.toBeNull()
  })
})
