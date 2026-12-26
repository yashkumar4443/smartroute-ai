import { Router, Response } from 'express';
import { ruleCache } from '../cache/ruleCache';
import { repository } from '../db/repository';
import { testRulePattern } from '../engine/ruleEngine';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// Viewers and Admins can list rules
router.get('/', requireAuth, requireRole('admin', 'viewer'), async (_req: AuthenticatedRequest, res: Response) => {
  const rules = await repository.getRules();
  res.json({ rules });
});

// Test a rule pattern ad-hoc without saving
router.post('/test', requireAuth, requireRole('admin', 'viewer'), (req: AuthenticatedRequest, res: Response) => {
  const { pattern, responseTemplate, query } = req.body as {
    pattern?: string;
    responseTemplate?: string;
    query?: string;
  };

  if (!pattern || !responseTemplate || !query) {
    res.status(400).json({ error: 'pattern, responseTemplate, and query are required.' });
    return;
  }

  const result = testRulePattern(pattern, responseTemplate, query);
  res.json(result);
});

// Admin-only: Create rule
router.post('/', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { name, pattern, responseTemplate, isActive, priority } = req.body as {
    name?: string;
    pattern?: string;
    responseTemplate?: string;
    isActive?: boolean;
    priority?: number;
  };

  if (!name || !pattern || !responseTemplate) {
    res.status(400).json({ error: 'name, pattern, and responseTemplate are required.' });
    return;
  }

  const rule = await repository.createRule({
    name: name.trim(),
    pattern: pattern.trim(),
    responseTemplate: responseTemplate.trim(),
    isActive: isActive ?? true,
    priority: priority ?? 100,
  });

  await ruleCache.invalidate();
  res.status(201).json({ rule });
});

// Admin-only: Update rule
router.put('/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const updated = await repository.updateRule(String(id), req.body);
  if (!updated) {
    res.status(404).json({ error: 'Rule not found' });
    return;
  }

  await ruleCache.invalidate();
  res.json({ rule: updated });
});

// Admin-only: Toggle active/inactive live
router.patch('/:id/toggle', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const existing = await repository.getRuleById(String(id));
  if (!existing) {
    res.status(404).json({ error: 'Rule not found' });
    return;
  }

  const updated = await repository.updateRule(String(id), { isActive: !existing.isActive });
  await ruleCache.invalidate();
  res.json({ rule: updated });
});

// Admin-only: Delete rule
router.delete('/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const deleted = await repository.deleteRule(String(id));
  if (!deleted) {
    res.status(404).json({ error: 'Rule not found' });
    return;
  }

  await ruleCache.invalidate();
  res.json({ deleted: true, id });
});

export default router;
