import { describe, expect, it } from 'vitest'

import { formatCurrency, formatNumber, parsePolicyReference, riskColor } from '../lib/utils'

describe('formatCurrency', () => {
  it('formats positive USD amount', () => {
    expect(formatCurrency(1234)).toBe('$1,234')
  })

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('$0')
  })
})

describe('formatNumber', () => {
  it('formats integer with no fraction digits by default', () => {
    expect(formatNumber(1234)).toBe('1,234')
  })

  it('respects fractionDigits', () => {
    expect(formatNumber(1.2345, 2)).toBe('1.23')
  })
})

describe('riskColor', () => {
  it('maps Low to risk-low classes', () => {
    expect(riskColor('Low').text).toBe('text-risk-low')
  })

  it('maps Medium to risk-medium classes', () => {
    expect(riskColor('Medium').text).toBe('text-risk-medium')
  })

  it('maps High to risk-high classes', () => {
    expect(riskColor('High').text).toBe('text-risk-high')
  })
})

describe('parsePolicyReference', () => {
  it('extracts source and body when bracket prefix is present', () => {
    const result = parsePolicyReference('[AML-2.1] Verify customer identity')
    expect(result.source).toBe('AML-2.1')
    expect(result.body).toBe('Verify customer identity')
  })

  it('returns null source when no bracket prefix', () => {
    const result = parsePolicyReference('Plain policy text')
    expect(result.source).toBeNull()
    expect(result.body).toBe('Plain policy text')
  })
})
