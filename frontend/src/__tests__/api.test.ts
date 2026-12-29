import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { describeError } from '../lib/errors'
import { translate } from '../lib/i18n'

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
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/investigations/42',
    expect.not.objectContaining({ method: 'POST' }),
  )
})

it('explains a missing response instead of showing the raw browser error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  const error = await api.health().catch((e: Error) => e)
  expect(describeError(error as Error, (key) => translate('id', key))).toMatch(/^Server tidak merespons/)
})

it('never shows an empty error', async () => {
  const response = { ok: false, status: 418, statusText: '', json: async () => { throw new Error() } }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
  await expect(api.health()).rejects.toThrow('HTTP 418')
})
