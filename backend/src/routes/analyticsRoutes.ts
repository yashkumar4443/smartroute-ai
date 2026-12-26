import { Router, Request, Response } from 'express';
import { repository } from '../db/repository';
import { mineRuleSuggestions } from '../engine/ruleMiner';
import { AnalyticsOverview, TimeSeriesPoint } from '../types';

const router = Router();

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number(val.toFixed(2));
}

router.get('/overview', async (_req: Request, res: Response) => {
  const logs = await repository.getAllLogs();

  const detLogs = logs.filter((l) => l.route === 'deterministic');
  const llmLogs = logs.filter((l) => l.route === 'llm');

  const totalRequests = logs.length;
  const deterministicHits = detLogs.length;
  const llmFallbacks = llmLogs.length;
  const bypassRatePercent =
    totalRequests > 0 ? Number(((deterministicHits / totalRequests) * 100).toFixed(1)) : 0;

  const medianDeterministicLatencyMs = median(detLogs.map((l) => l.latencyMs));
  const medianLlmLatencyMs = median(llmLogs.map((l) => l.latencyMs));

  const totalCostSavedUsd = Number(
    detLogs.reduce((acc, l) => acc + l.estimatedCostSavedUsd, 0).toFixed(4)
  );
  const totalLlmCostUsd = Number(
    llmLogs.reduce((acc, l) => acc + l.estimatedCostUsd, 0).toFixed(4)
  );

  // Group into hourly buckets for time-series chart
  const bucketMap = new Map<
    string,
    { det: number; llm: number; detLat: number[]; llmLat: number[] }
  >();

  const chronological = [...logs].reverse();
  for (const log of chronological) {
    const d = new Date(log.timestamp);
    const label = `${String(d.getHours()).padStart(2, '0')}:00`;
    const entry = bucketMap.get(label) || { det: 0, llm: 0, detLat: [], llmLat: [] };
    if (log.route === 'deterministic') {
      entry.det += 1;
      entry.detLat.push(log.latencyMs);
    } else {
      entry.llm += 1;
      entry.llmLat.push(log.latencyMs);
    }
    bucketMap.set(label, entry);
  }

  const timeSeries: TimeSeriesPoint[] = Array.from(bucketMap.entries())
    .slice(-12)
    .map(([bucket, stats]) => ({
      bucket,
      deterministic: stats.det,
      llm: stats.llm,
      avgDeterministicLatencyMs:
        stats.detLat.length > 0
          ? Number((stats.detLat.reduce((a, b) => a + b, 0) / stats.detLat.length).toFixed(2))
          : 0,
      avgLlmLatencyMs:
        stats.llmLat.length > 0
          ? Number((stats.llmLat.reduce((a, b) => a + b, 0) / stats.llmLat.length).toFixed(2))
          : 0,
    }));

  const overview: AnalyticsOverview = {
    totalRequests,
    deterministicHits,
    llmFallbacks,
    bypassRatePercent,
    medianDeterministicLatencyMs,
    medianLlmLatencyMs,
    totalCostSavedUsd,
    totalLlmCostUsd,
    timeSeries,
  };

  res.json(overview);
});

router.get('/suggestions', async (_req: Request, res: Response) => {
  const [logs, rules] = await Promise.all([repository.getAllLogs(), repository.getRules()]);
  const suggestions = mineRuleSuggestions(logs, rules, 2);
  res.json({ suggestions });
});

router.get('/logs', async (req: Request, res: Response) => {
  const limit = Math.min(Number(req.query.limit || 50), 200);
  const logs = await repository.getLogs(limit);
  res.json({ logs });
});

export default router;
