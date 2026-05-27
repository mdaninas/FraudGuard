export type RiskLevel = 'Low' | 'Medium' | 'High'

export interface Transaction {
  transaction_id: string
  transaction_amount: number
  login_attempts: number
  device_risk_score: number
  transfer_frequency: number
  anomaly_score: number
  account_age_days: number
  transaction_time_hour: number
  failed_transactions_last_30d: number
  avg_monthly_balance: number
  daily_transaction_count: number
  geo_distance_km: number
  session_duration_minutes: number
  transaction_velocity_score: number
  payment_channel: string
  authentication_type: string
  card_present_flag: 0 | 1
  international_transaction_flag: 0 | 1
  suspicious_ip_flag: 0 | 1
  fraud_flag: 0 | 1
}

export interface RiskResult {
  risk_score: number
  risk_level: RiskLevel
  flagged: boolean
  review_required: boolean
  reasons: string[]
  flagged_by: string
}

export interface SuspiciousRow extends Transaction {
  risk: RiskResult
}

export interface InvestigationReport {
  transaction_id: string
  risk_score: number
  risk_level: RiskLevel
  flagged: boolean
  review_required: boolean
  flagged_by: string
  suspicious_factors: string[]
  policy_references: string[]
  recommended_actions: string[]
  final_assessment: string
}

export interface InvestigationLog {
  id: number
  transaction_id: string
  risk_score: number
  risk_level: RiskLevel
  flagged: boolean
  review_required: boolean
  suspicious_factors: string[]
  policy_references: string[]
  recommended_actions: string[]
  final_assessment: string
  created_at: string
}

export type ScoringEngine = 'rule' | 'ml'

export interface EvaluationResult {
  engine: ScoringEngine
  rows_evaluated: number
  threshold: number
  accuracy: number
  precision: number
  recall: number
  f1: number
  confusion_matrix: {
    true_negative: number
    false_positive: number
    false_negative: number
    true_positive: number
  }
}
