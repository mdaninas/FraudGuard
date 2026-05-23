import { describe, expect, it } from 'vitest'

import { translate } from '../lib/i18n'

describe('translate', () => {
  it('returns English translation', () => {
    expect(translate('en', 'risk.low')).toBe('Low')
  })

  it('returns Indonesian translation', () => {
    expect(translate('id', 'risk.low')).toBe('Rendah')
  })

  it('interpolates {n} placeholder', () => {
    expect(translate('en', 'suspicious.topN', { n: 25 })).toBe('Top 25')
  })

  it('interpolates {n} for Indonesian', () => {
    expect(translate('id', 'history.limitN', { n: 10 })).toBe('10 terakhir')
  })
})
