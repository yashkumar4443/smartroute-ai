import { Router, Request, Response } from 'express';
import { repository } from '../db/repository';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'smartroute-ai',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get('/metrics', async (_req: Request, res: Response) => {
  const logs = await repository.getAllLogs();
  const total = logs.length;
  const detHits = logs.filter((l) => l.route === 'deterministic').length;
  const llmFallbacks = logs.filter((l) => l.route === 'llm').length;
  const avgLatency =
    total > 0 ? (logs.reduce((sum, l) => sum + l.latencyMs, 0) / total).toFixed(2) : '0.00';

  const metricsText = [
    '# HELP smartroute_requests_total Total number of queries processed by SmartRoute AI',
    '# TYPE smartroute_requests_total counter',
    `smartroute_requests_total ${total}`,
    '',
    '# HELP smartroute_rule_hits_total Total number of queries served deterministically',
    '# TYPE smartroute_rule_hits_total counter',
    `smartroute_rule_hits_total ${detHits}`,
    '',
    '# HELP smartroute_llm_fallbacks_total Total number of queries routed to LLM fallback',
    '# TYPE smartroute_llm_fallbacks_total counter',
    `smartroute_llm_fallbacks_total ${llmFallbacks}`,
    '',
    '# HELP smartroute_avg_latency_ms Average request latency in milliseconds',
    '# TYPE smartroute_avg_latency_ms gauge',
    `smartroute_avg_latency_ms ${avgLatency}`,
    '',
  ].join('\n');

  res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  res.send(metricsText);
});

export default router;
