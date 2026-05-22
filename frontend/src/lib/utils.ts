import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

import type { RiskLevel } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatNumber(value: number, fractionDigits = 0) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

export function riskColor(level: RiskLevel) {
  switch (level) {
    case 'High':
      return {
        text: 'text-risk-high',
        bg: 'bg-risk-high-soft',
        bgSolid: 'bg-risk-high',
        border: 'border-risk-high/30',
        ring: 'ring-risk-high/40',
        stroke: 'stroke-risk-high',
      }
    case 'Medium':
      return {
        text: 'text-risk-medium',
        bg: 'bg-risk-medium-soft',
        bgSolid: 'bg-risk-medium',
        border: 'border-risk-medium/30',
        ring: 'ring-risk-medium/40',
        stroke: 'stroke-risk-medium',
      }
    default:
      return {
        text: 'text-risk-low',
        bg: 'bg-risk-low-soft',
        bgSolid: 'bg-risk-low',
        border: 'border-risk-low/30',
        ring: 'ring-risk-low/40',
        stroke: 'stroke-risk-low',
      }
  }
}

export function parsePolicyReference(ref: string): { source: string | null; body: string } {
  const match = ref.match(/^\[([^\]]+)\]\s*(.*)$/s)
  if (!match) return { source: null, body: ref }
  return { source: match[1], body: match[2] }
}
