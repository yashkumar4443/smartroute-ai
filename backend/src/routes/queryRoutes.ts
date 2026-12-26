import { Router, Request, Response } from 'express';
import { ruleCache } from '../cache/ruleCache';
import { repository } from '../db/repository';
import { RuleEngine } from '../engine/ruleEngine';
import { estimateSavedLlmCost, generateLlmResponse } from '../llm/llmAdapter';
import { QueryResponse } from '../types';

const router = Router();
const engine = new RuleEngine();

async function getCachedActiveRules() {
  const cached = await ruleCache.get();
  if (cached) return cached;

  const activeRules = await repository.getActiveRules();
  await ruleCache.set(activeRules);
  return activeRules;
}

router.post('/', async (req: Request, res: Response) => {
  const { query } = req.body as { query?: string };

  if (!query || typeof query !== 'string' || !query.trim()) {
    res.status(400).json({ error: 'A non-empty "query" string is required.' });
    return;
  }

  const startNs = process.hrtime.bigint();
  const activeRules = await getCachedActiveRules();
  engine.loadRules(activeRules);

  const match = engine.match(query);

  if (match) {
    const endNs = process.hrtime.bigint();
    const latencyMs = Number((Number(endNs - startNs) / 1_000_000).toFixed(2));
    const savedCost = estimateSavedLlmCost(query, match.renderedResponse);

    // Record hit and log
    await Promise.all([
      repository.incrementRuleHit(match.rule.id),
      repository.createLog({
        query: query.trim(),
        route: 'deterministic',
        latencyMs,
        matchedRuleId: match.rule.id,
        matchedPlaceholders: match.placeholders,
        estimatedTokens: 0,
        estimatedCostUsd: 0,
        estimatedCostSavedUsd: savedCost,
        timestamp: new Date().toISOString(),
      }),
    ]);

    const response: QueryResponse = {
      answer: match.renderedResponse,
      route: 'deterministic',
      latencyMs,
      matchedRuleId: match.rule.id,
      matchedRuleName: match.rule.name,
      matchedPlaceholders: match.placeholders,
      estimatedCostSaved: savedCost,
      estimatedCost: 0,
    };

    res.json(response);
    return;
  }

  // Fallback to LLM Adapter
  const llmResult = await generateLlmResponse(query);
  const endNs = process.hrtime.bigint();
  const latencyMs = Number((Number(endNs - startNs) / 1_000_000).toFixed(2));

  await repository.createLog({
    query: query.trim(),
    route: 'llm',
    latencyMs,
    matchedRuleId: null,
    matchedPlaceholders: {},
    estimatedTokens: llmResult.estimatedTokens,
    estimatedCostUsd: llmResult.estimatedCostUsd,
    estimatedCostSavedUsd: 0,
    timestamp: new Date().toISOString(),
  });

  const response: QueryResponse = {
    answer: llmResult.answer,
    route: 'llm',
    latencyMs,
    matchedRuleId: null,
    matchedRuleName: null,
    matchedPlaceholders: {},
    estimatedCostSaved: 0,
    estimatedCost: llmResult.estimatedCostUsd,
  };

  res.json(response);
});

export default router;
