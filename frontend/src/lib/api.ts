import type {
  EvaluationResult,
  InvestigationLog,
  InvestigationReport,
  SuspiciousRow,
  Transaction,
} from './types'
import type { Lang } from './i18n'

const BASE = import.meta.env.VITE_API_BASE ?? '/api'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const TIMEOUT_MS = 30_000
// Longer than the server's own worst case, which includes two retried LLM calls.
const INVESTIGATE_TIMEOUT_MS = 200_000

/** Used as the status when the server never answered. */
export const NO_RESPONSE = 0

async function request<T>(path: string, init?: RequestInit, timeoutMs = TIMEOUT_MS): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      ...init,
    })
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : 'No response', NO_RESPONSE)
  }

  if (!response.ok) {
    let detail = response.statusText || `HTTP ${response.status}`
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
  getTransaction: (id: string) => request<Transaction>(`/transactions/${encodeURIComponent(id)}`),
  listSuspicious: (limit = 10) =>
    request<SuspiciousRow[]>(`/transactions/suspicious/top?limit=${limit}`),
  investigate: (id: string, language: Lang = 'en') =>
    request<InvestigationReport>(`/investigate/${encodeURIComponent(id)}?language=${language}`, { method: 'POST' }, INVESTIGATE_TIMEOUT_MS),
  evaluate: (threshold = 70, engine: 'rule' | 'ml' = 'rule') =>
    request<EvaluationResult>(
      `/evaluate?threshold=${threshold}&engine=${engine}`,
      { method: 'POST' },
    ),
  listInvestigations: (limit = 20) =>
    request<InvestigationLog[]>(`/investigations?limit=${limit}`),
  getInvestigation: (id: string) =>
    request<InvestigationLog>(`/investigations/${encodeURIComponent(id)}`),
}
