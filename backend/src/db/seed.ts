import { Repository, repository } from './repository';
import { RequestLog, Rule } from '../types';

export const SAMPLE_RULES: Rule[] = [
  {
    id: 'rule_order_status',
    name: 'Order Status Lookup',
    pattern: 'order status {order_id}',
    responseTemplate:
      'Order {order_id} is currently IN TRANSIT via Express Courier. Expected delivery: Tomorrow by 6:00 PM.',
    isActive: true,
    priority: 10,
    hitCount: 34,
    createdAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
  {
    id: 'rule_reset_password',
    name: 'Password Reset Flow',
    pattern: 'reset password for {email}',
    responseTemplate:
      'A secure password reset link has been dispatched to {email}. The link expires in 15 minutes.',
    isActive: true,
    priority: 20,
    hitCount: 28,
    createdAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_pricing_plan',
    name: 'Plan Pricing Info',
    pattern: 'pricing for {plan}',
    responseTemplate:
      'The {plan} plan includes unlimited deterministic routing, RBAC, and 99.95% SLA. Visit /billing/plans/{plan} for volume tiers.',
    isActive: true,
    priority: 30,
    hitCount: 19,
    createdAt: new Date(Date.now() - 86400_000 * 4).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_invoice_lookup',
    name: 'Invoice Receipt Lookup',
    pattern: 'download invoice {invoice_id}',
    responseTemplate:
      'Your PDF receipt for invoice {invoice_id} is ready at https://billing.smartroute.dev/invoices/{invoice_id}.pdf',
    isActive: true,
    priority: 40,
    hitCount: 14,
    createdAt: new Date(Date.now() - 86400_000 * 4).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_cancel_sub',
    name: 'Cancel Subscription',
    pattern: 'cancel subscription for {email}',
    responseTemplate:
      'Subscription cancellation for {email} has been scheduled for the end of the current billing cycle. No further charges will occur.',
    isActive: true,
    priority: 50,
    hitCount: 11,
    createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_api_rate_limit',
    name: 'API Rate Limits FAQ',
    pattern: 'what is the api rate limit',
    responseTemplate:
      'Standard API keys allow 1,000 requests/minute for deterministic routes and 120 requests/minute for LLM fallbacks.',
    isActive: true,
    priority: 60,
    hitCount: 16,
    createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_support_hours',
    name: 'Support Hours',
    pattern: 'support hours',
    responseTemplate:
      'Live engineering support is available Monday–Friday, 08:00–20:00 UTC, with 24/7 PagerDuty coverage for Enterprise SLAs.',
    isActive: true,
    priority: 70,
    hitCount: 9,
    createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_sla_uptime',
    name: 'SLA & Uptime Guarantee',
    pattern: 'what is your sla uptime',
    responseTemplate:
      'SmartRoute AI guarantees 99.95% uptime on Pro and 99.99% uptime on Enterprise plans. Live status: status.smartroute.dev',
    isActive: true,
    priority: 80,
    hitCount: 8,
    createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_ticket_status',
    name: 'Support Ticket Status',
    pattern: 'check ticket {ticket_id}',
    responseTemplate:
      'Support ticket {ticket_id} is currently assigned to Tier-2 Engineering and marked as In Progress.',
    isActive: true,
    priority: 90,
    hitCount: 12,
    createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
  {
    id: 'rule_webhook_retry',
    name: 'Webhook Retry Policy',
    pattern: 'webhook retry policy',
    responseTemplate:
      'Failed webhooks are retried with exponential backoff up to 5 times over 24 hours (1m, 5m, 30m, 2h, 12h).',
    isActive: false,
    priority: 100,
    hitCount: 3,
    createdAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
  },
];

export function generateSampleLogs(count = 120): RequestLog[] {
  const deterministicSamples: Array<{
    query: string;
    ruleId: string;
    placeholders: Record<string, string>;
  }> = [
    { query: 'order status ORD-1042', ruleId: 'rule_order_status', placeholders: { order_id: 'ORD-1042' } },
    { query: 'order status ORD-8891', ruleId: 'rule_order_status', placeholders: { order_id: 'ORD-8891' } },
    { query: 'reset password for alice@acme.io', ruleId: 'rule_reset_password', placeholders: { email: 'alice@acme.io' } },
    { query: 'reset password for bob@startup.dev', ruleId: 'rule_reset_password', placeholders: { email: 'bob@startup.dev' } },
    { query: 'pricing for enterprise', ruleId: 'rule_pricing_plan', placeholders: { plan: 'enterprise' } },
    { query: 'pricing for pro', ruleId: 'rule_pricing_plan', placeholders: { plan: 'pro' } },
    { query: 'download invoice INV-4402', ruleId: 'rule_invoice_lookup', placeholders: { invoice_id: 'INV-4402' } },
    { query: 'what is the api rate limit', ruleId: 'rule_api_rate_limit', placeholders: {} },
    { query: 'check ticket TKT-9012', ruleId: 'rule_ticket_status', placeholders: { ticket_id: 'TKT-9012' } },
    { query: 'support hours', ruleId: 'rule_support_hours', placeholders: {} },
  ];

  // Repeated LLM fallback clusters so Auto-Rule Mining immediately surfaces high-value suggestions
  const llmSamples = [
    'how do I export analytics to csv',
    'how do I export analytics to csv',
    'how do I export analytics to csv?',
    'how to configure saml sso for okta',
    'how to configure saml sso for okta',
    'how to configure saml sso for okta',
    'refund policy for order ORD-3310',
    'refund policy for order ORD-5120',
    'refund policy for order ORD-7741',
    'can I rotate my api key without downtime',
    'can I rotate my api key without downtime',
    'where do I add a team member',
  ];

  const logs: RequestLog[] = [];
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    // Spread logs across last 24 hours
    const offsetMs = Math.floor(((count - i) / count) * 24 * 60 * 60 * 1000);
    const timestamp = new Date(now - offsetMs).toISOString();
    const isDeterministic = i % 10 < 7; // ~70% deterministic bypass rate

    if (isDeterministic) {
      const sample = deterministicSamples[i % deterministicSamples.length];
      const latencyMs = Number((1.2 + (i % 7) * 0.9).toFixed(2));
      logs.push({
        id: `log_seed_${i + 1}`,
        query: sample.query,
        route: 'deterministic',
        latencyMs,
        matchedRuleId: sample.ruleId,
        matchedPlaceholders: sample.placeholders,
        estimatedTokens: 0,
        estimatedCostUsd: 0,
        estimatedCostSavedUsd: 0.00045,
        timestamp,
      });
    } else {
      const query = llmSamples[i % llmSamples.length];
      const latencyMs = Number((420 + (i % 15) * 32).toFixed(2));
      const tokens = 140 + (i % 6) * 20;
      const cost = Number(((tokens / 1000) * 0.0025).toFixed(6));
      logs.push({
        id: `log_seed_${i + 1}`,
        query,
        route: 'llm',
        latencyMs,
        matchedRuleId: null,
        matchedPlaceholders: {},
        estimatedTokens: tokens,
        estimatedCostUsd: cost,
        estimatedCostSavedUsd: 0,
        timestamp,
      });
    }
  }

  return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export async function seedIfEmpty(repo: Repository = repository): Promise<boolean> {
  const existingCount = await repo.countRules();
  if (existingCount > 0) {
    return false;
  }
  await repo.bulkInsertRules(SAMPLE_RULES);
  await repo.bulkInsertLogs(generateSampleLogs(120));
  return true;
}

if (require.main === module) {
  (async () => {
    await repository.init();
    const seeded = await seedIfEmpty(repository);
    console.log(seeded ? 'Seeded 10 rules and 120 historical logs.' : 'Database already populated.');
    await repository.close();
  })();
}
