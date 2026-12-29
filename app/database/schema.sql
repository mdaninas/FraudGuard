CREATE TABLE IF NOT EXISTS transactions (
    transaction_id TEXT PRIMARY KEY,
    transaction_amount REAL NOT NULL,
    login_attempts INTEGER,
    device_risk_score REAL,
    transfer_frequency INTEGER,
    anomaly_score REAL,
    account_age_days INTEGER,
    transaction_time_hour INTEGER,
    failed_transactions_last_30d INTEGER,
    avg_monthly_balance REAL,
    daily_transaction_count INTEGER,
    geo_distance_km REAL,
    session_duration_minutes REAL,
    transaction_velocity_score REAL,
    payment_channel TEXT,
    authentication_type TEXT,
    card_present_flag INTEGER,
    international_transaction_flag INTEGER,
    suspicious_ip_flag INTEGER,
    fraud_flag INTEGER
);

CREATE TABLE IF NOT EXISTS investigation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_id TEXT NOT NULL,
    risk_score INTEGER NOT NULL,
    risk_level TEXT NOT NULL,
    flagged INTEGER NOT NULL,
    review_required INTEGER NOT NULL,
    suspicious_factors TEXT,
    policy_references TEXT,
    recommended_actions TEXT,
    final_assessment TEXT,
    narrative_available INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id)
);
