import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { api, ApiError } from '../lib/api'
import type { InvestigationLog } from '../lib/types'
import { HistoryPage } from '../pages/HistoryPage'
import { AppProviders } from '../providers/AppProviders'

const saved: InvestigationLog = {
  id: 42, transaction_id: '1000028', risk_score: 80, risk_level: 'High',
  flagged: true, review_required: true, flagged_by: 'rule_based_risk_scoring_engine',
  suspicious_factors: ['High anomaly'], policy_references: [], recommended_actions: [],
  final_assessment: 'The original saved assessment.', narrative_available: true, created_at: '2026-09-15T08:00:00+00:00',
}

function renderHistory(path = '/history') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <AppProviders><QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}><HistoryPage /></MemoryRouter>
    </QueryClientProvider></AppProviders>,
  )
}

afterEach(() => vi.restoreAllMocks())

describe('saved investigation history', () => {
  it('opens the selected log even when two reports share a transaction ID', async () => {
    vi.spyOn(api, 'listInvestigations').mockResolvedValue([
      saved, { ...saved, id: 41, final_assessment: 'An older assessment.' },
    ])
    const read = vi.spyOn(api, 'getInvestigation').mockResolvedValue({
      ...saved, id: 41, final_assessment: 'An older assessment.',
    })
    const investigate = vi.spyOn(api, 'investigate')
    renderHistory()
    const links = await screen.findAllByRole('link', { name: '1000028' })
    await userEvent.click(links[1])
    expect(await screen.findByText('An older assessment.')).toBeInTheDocument()
    expect(read).toHaveBeenCalledWith('41')
    expect(investigate).not.toHaveBeenCalled()
  })

  it('loads a saved report from a direct URL', async () => {
    const list = vi.spyOn(api, 'listInvestigations')
    vi.spyOn(api, 'getInvestigation').mockResolvedValue(saved)
    renderHistory('/history?report=42')
    expect(await screen.findByText(saved.final_assessment)).toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
  })

  it('shows a missing report error without starting an investigation', async () => {
    vi.spyOn(api, 'getInvestigation').mockRejectedValue(new ApiError('Investigation not found', 404))
    const investigate = vi.spyOn(api, 'investigate')
    renderHistory('/history?report=999')
    expect(await screen.findByRole('alert')).toHaveTextContent('Investigation not found')
    expect(investigate).not.toHaveBeenCalled()
  })
})
