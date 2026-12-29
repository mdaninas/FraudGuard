import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { api } from '../lib/api'
import { EvaluatePage } from '../pages/EvaluatePage'
import { AppProviders } from '../providers/AppProviders'

afterEach(() => vi.restoreAllMocks())

it('shows held-out shares and the single-feature baseline', async () => {
  vi.spyOn(api, 'evaluate').mockImplementation(async (threshold = 70, engine = 'rule') => ({
    threshold, engine, split: 'test', rows_evaluated: 100, accuracy: 0.8, precision: 0.5, recall: 0.5, f1: 0.5,
    baseline: { anomaly_min: 0.6, precision: 0.73, recall: 0.896, f1: 0.8044 },
    confusion_matrix: { true_negative: 70, false_positive: 10, false_negative: 10, true_positive: 10 },
  }))
  render(
    <AppProviders><QueryClientProvider client={new QueryClient()}>
      <EvaluatePage />
    </QueryClientProvider></AppProviders>,
  )
  expect(await screen.findByText('10.0% of test data')).toBeInTheDocument()
  expect(screen.getByText('70.0% of test data')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /ML model/ }))
  expect(await screen.findByText(/73.0% precision, 89.6% recall and an F1 of 0.80/)).toBeInTheDocument()
})
