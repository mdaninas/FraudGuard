import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { LanguageToggle } from '../components/LanguageToggle'
import { api } from '../lib/api'
import type { InvestigationReport } from '../lib/types'
import { InvestigatePage } from '../pages/InvestigatePage'
import { AppProviders } from '../providers/AppProviders'

const report: InvestigationReport = {
  transaction_id: '1000028', risk_score: 80, risk_level: 'High', flagged: true,
  review_required: true, flagged_by: 'rule_based_risk_scoring_engine',
  suspicious_factors: [], policy_references: [], recommended_actions: [],
  final_assessment: 'Laporan dalam bahasa Indonesia.', narrative_available: true,
}

afterEach(() => { vi.restoreAllMocks(); window.localStorage.clear() })

it('submits the selected language and invalidates cached history', async () => {
  window.localStorage.setItem('fg.lang', 'id')
  const client = new QueryClient()
  client.setQueryData(['investigations', 20], [])
  const investigate = vi.spyOn(api, 'investigate').mockResolvedValue(report)
  render(
    <AppProviders><QueryClientProvider client={client}>
      <MemoryRouter><InvestigatePage /></MemoryRouter>
    </QueryClientProvider></AppProviders>,
  )
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'ID transaksi' }), '1000028')
  await user.click(screen.getByRole('button', { name: /Investigasi/ }))
  expect(await screen.findByText(report.final_assessment)).toBeInTheDocument()
  expect(investigate).toHaveBeenCalledWith('1000028', 'id')
  expect(client.getQueryState(['investigations', 20])?.isInvalidated).toBe(true)
})

it('does not repeat a URL-triggered investigation in StrictMode or on language change', async () => {
  const investigate = vi.spyOn(api, 'investigate').mockResolvedValue(report)
  render(
    <StrictMode><AppProviders><QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/?tx=1000028']}>
        <LanguageToggle /><InvestigatePage />
      </MemoryRouter>
    </QueryClientProvider></AppProviders></StrictMode>,
  )
  await screen.findByText(report.final_assessment)
  await userEvent.click(screen.getByRole('button', { name: 'ID' }))
  await waitFor(() => expect(document.documentElement.lang).toBe('id'))
  expect(investigate).toHaveBeenCalledTimes(1)
})

it('says when the AI narrative is missing but still shows the score', async () => {
  vi.spyOn(api, 'investigate').mockResolvedValue({ ...report, narrative_available: false })
  render(
    <AppProviders><QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/?tx=1000028']}><InvestigatePage /></MemoryRouter>
    </QueryClientProvider></AppProviders>,
  )
  expect(await screen.findByText(/AI narrative is unavailable/)).toBeInTheDocument()
  expect(screen.getByText('80')).toBeInTheDocument()
})
