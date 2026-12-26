import { RequestLog, Rule, RuleSuggestion } from '../types';
import { compileRulePattern } from './ruleEngine';

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const ORDER_RE = /\b(?:ORD|INV|TKT|#)[-_]?\d{3,}\b/gi;
const NUMBER_RE = /\b\d+(?:\.\d+)?\b/g;

/**
 * Normalizes a raw user query into a canonical pattern candidate by masking
 * common entities (emails, order/ticket IDs, numbers) and stripping punctuation.
 */
export function normalizeQueryToCandidate(query: string): string {
  return query
    .trim()
    .replace(EMAIL_RE, '{email}')
    .replace(ORDER_RE, '{order_id}')
    .replace(NUMBER_RE, '{number}')
    .replace(/[?!.,]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9_{}\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Clusters repeated LLM fallback queries and generates deterministic rule suggestions.
 */
export function mineRuleSuggestions(
  logs: RequestLog[],
  existingRules: Rule[],
  minOccurrences = 2
): RuleSuggestion[] {
  const llmLogs = logs.filter((l) => l.route === 'llm');
  if (llmLogs.length === 0) return [];

  const compiledExisting = existingRules.map((r) => compileRulePattern(r.pattern).regex);

  interface Cluster {
    normalizedKey: string;
    tokens: Set<string>;
    queries: string[];
    totalLatency: number;
    totalCost: number;
  }

  const clusters: Cluster[] = [];

  for (const log of llmLogs) {
    // Skip queries that already match an existing rule
    const alreadyCovered = compiledExisting.some((re) => re.test(log.query.trim()));
    if (alreadyCovered) continue;

    const normalized = normalizeQueryToCandidate(log.query);
    if (!normalized) continue;
    const tokens = tokenize(normalized);

    let matchedCluster: Cluster | null = null;
    for (const cluster of clusters) {
      if (cluster.normalizedKey === normalized || jaccardSimilarity(cluster.tokens, tokens) >= 0.72) {
        matchedCluster = cluster;
        break;
      }
    }

    if (matchedCluster) {
      matchedCluster.queries.push(log.query);
      matchedCluster.totalLatency += log.latencyMs;
      matchedCluster.totalCost += log.estimatedCostUsd;
    } else {
      clusters.push({
        normalizedKey: normalized,
        tokens,
        queries: [log.query],
        totalLatency: log.latencyMs,
        totalCost: log.estimatedCostUsd,
      });
    }
  }

  return clusters
    .filter((c) => c.queries.length >= minOccurrences)
    .sort((a, b) => b.queries.length - a.queries.length)
    .slice(0, 8)
    .map((cluster, idx) => {
      const uniqueSamples = Array.from(new Set(cluster.queries)).slice(0, 3);
      const avgCost = cluster.totalCost / cluster.queries.length;
      // Extrapolate 30x monthly volume for estimated monthly savings
      const estimatedMonthlySavingsUsd = Number((avgCost * cluster.queries.length * 30).toFixed(4));

      return {
        id: `sug_${idx + 1}_${Buffer.from(cluster.normalizedKey).toString('base64url').slice(0, 8)}`,
        normalizedKey: cluster.normalizedKey,
        suggestedPattern: cluster.normalizedKey,
        suggestedResponseTemplate: buildSuggestedTemplate(cluster.normalizedKey),
        sampleQueries: uniqueSamples,
        occurrences: cluster.queries.length,
        avgLatencyMs: Math.round(cluster.totalLatency / cluster.queries.length),
        estimatedMonthlySavingsUsd,
      };
    });
}

function buildSuggestedTemplate(pattern: string): string {
  if (pattern.includes('{order_id}')) {
    return 'Deterministic response: Order {order_id} is currently being processed. Track live updates in your Orders dashboard.';
  }
  if (pattern.includes('{email}')) {
    return 'Deterministic response: Account request for {email} has been queued. Check your inbox for confirmation.';
  }
  return `Deterministic response for "${pattern}": Request handled instantly without LLM fallback.`;
}
