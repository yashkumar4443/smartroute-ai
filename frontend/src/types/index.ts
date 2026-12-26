export type RouteType = 'deterministic' | 'llm';
export type UserRole = 'admin' | 'viewer';

export interface Rule {
  id: string;
  name: string;
  pattern: string;
  responseTemplate: string;
  isActive: boolean;
  priority: number;
  hitCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface QueryResponse {
  answer: string;
  route: RouteType;
  latencyMs: number;
  matchedRuleId: string | null;
  matchedRuleName: string | null;
  matchedPlaceholders: Record<string, string>;
  estimatedCostSaved: number;
  estimatedCost: number;
}

export interface TimeSeriesPoint {
  bucket: string;
  deterministic: number;
  llm: number;
  avgDeterministicLatencyMs: number;
  avgLlmLatencyMs: number;
}

export interface AnalyticsOverview {
  totalRequests: number;
  deterministicHits: number;
  llmFallbacks: number;
  bypassRatePercent: number;
  medianDeterministicLatencyMs: number;
  medianLlmLatencyMs: number;
  totalCostSavedUsd: number;
  totalLlmCostUsd: number;
  timeSeries: TimeSeriesPoint[];
}

export interface RuleSuggestion {
  id: string;
  normalizedKey: string;
  suggestedPattern: string;
  suggestedResponseTemplate: string;
  sampleQueries: string[];
  occurrences: number;
  avgLatencyMs: number;
  estimatedMonthlySavingsUsd: number;
}
