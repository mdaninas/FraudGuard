import type {
  EvaluationResult,
  InvestigationLog,
  InvestigationReport,
  SuspiciousRow,
  Transaction,
} from './types'

const BASE = import.meta.env.VITE_API_BASE ?? '/api'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })

  if (!response.ok) {
    let detail = response.statusText
    try {
      const body = await response.json()
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      /* no JSON */
    }
    throw new ApiError(detail, response.status)
  }

  return response.json() as Promise<T>
}

export const api = {
  health: () => request<{ status: string }>('/health'),
  getTransaction: (id: string) => request<Transaction>(`/transactions/${id}`),
  listSuspicious: (limit = 10) =>
    request<SuspiciousRow[]>(`/transactions/suspicious/top?limit=${limit}`),
  investigate: (id: string) =>
    request<InvestigationReport>(`/investigate/${id}`, { method: 'POST' }),
  evaluate: (threshold = 70, engine: 'rule' | 'ml' = 'rule') =>
    request<EvaluationResult>(
      `/evaluate?threshold=${threshold}&engine=${engine}`,
      { method: 'POST' },
    ),
  listInvestigations: (limit = 20) =>
    request<InvestigationLog[]>(`/investigations?limit=${limit}`),
}
