import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../lib/api'

afterEach(() => vi.unstubAllGlobals())

it('encodes transaction IDs and forwards report language', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
  vi.stubGlobal('fetch', fetchMock)
  await api.investigate('tx/1?language=en', 'id')
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/investigate/tx%2F1%3Flanguage%3Den?language=id',
    expect.objectContaining({ method: 'POST' }),
  )
})

it('fetches saved reports using a read-only request', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
  vi.stubGlobal('fetch', fetchMock)
  await api.getInvestigation('42')
  expect(fetchMock).toHaveBeenCalledWith('/api/investigations/42', {
    headers: { 'Content-Type': 'application/json' },
  })
})
