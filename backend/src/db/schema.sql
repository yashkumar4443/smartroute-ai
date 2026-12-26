CREATE TABLE IF NOT EXISTS rules (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  pattern TEXT NOT NULL,
  response_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  priority INTEGER NOT NULL DEFAULT 100,
  hit_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS request_logs (
  id VARCHAR(64) PRIMARY KEY,
  query TEXT NOT NULL,
  route VARCHAR(32) NOT NULL CHECK (route IN ('deterministic', 'llm')),
  latency_ms DOUBLE PRECISION NOT NULL,
  matched_rule_id VARCHAR(64) REFERENCES rules(id) ON DELETE SET NULL,
  matched_placeholders JSONB NOT NULL DEFAULT '{}'::jsonb,
  estimated_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  estimated_cost_saved_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_request_logs_timestamp ON request_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_request_logs_route ON request_logs(route);
CREATE INDEX IF NOT EXISTS idx_rules_active_priority ON rules(is_active, priority ASC);
