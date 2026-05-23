import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { InvestigateForm } from '../components/InvestigateForm'
import { AppProviders } from '../providers/AppProviders'

function renderWithProviders(ui: React.ReactElement) {
  return render(<AppProviders>{ui}</AppProviders>)
}

describe('InvestigateForm', () => {
  it('submits typed transaction id', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<InvestigateForm onSubmit={onSubmit} />)

    const input = screen.getByPlaceholderText(/Transaction ID/i)
    await user.type(input, '1000123')
    await user.click(screen.getByRole('button', { name: /Investigate/i }))

    expect(onSubmit).toHaveBeenCalledWith('1000123')
  })

  it('submits sample id when chip is clicked', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<InvestigateForm onSubmit={onSubmit} />)

    await user.click(screen.getByRole('button', { name: /1000028/ }))

    expect(onSubmit).toHaveBeenCalledWith('1000028')
  })

  it('shows Processing state when isLoading', () => {
    renderWithProviders(<InvestigateForm onSubmit={() => {}} isLoading />)

    expect(screen.getByText(/Processing/i)).toBeInTheDocument()
    const input = screen.getByPlaceholderText(/Transaction ID/i) as HTMLInputElement
    expect(input).toBeDisabled()
  })

  it('does not call onSubmit when input is empty', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<InvestigateForm onSubmit={onSubmit} />)

    const submitBtn = screen.getByRole('button', { name: /Investigate/i })
    expect(submitBtn).toBeDisabled()
    await user.click(submitBtn)
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
