import request from 'supertest';
import { createApp } from '../src/app';
import { ruleCache } from '../src/cache/ruleCache';
import { repository } from '../src/db/repository';
import { seedIfEmpty } from '../src/db/seed';

const app = createApp();

describe('SmartRoute AI API Integration Tests', () => {
  let adminToken = '';
  let viewerToken = '';

  beforeAll(async () => {
    await repository.init();
    await seedIfEmpty(repository);
    await ruleCache.invalidate();

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    adminToken = adminLogin.body.token;

    const viewerLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'viewer', password: 'viewer123' });
    viewerToken = viewerLogin.body.token;
  });

  afterAll(async () => {
    await ruleCache.close();
    await repository.close();
  });

  it('serves /health and Prometheus /metrics', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const metrics = await request(app).get('/metrics');
    expect(metrics.status).toBe(200);
    expect(metrics.text).toContain('smartroute_requests_total');
    expect(metrics.text).toContain('smartroute_rule_hits_total');
  });

  it('routes matching queries deterministically in <15ms and falls back to LLM otherwise', async () => {
    const detRes = await request(app)
      .post('/api/query')
      .send({ query: 'order status ORD-7788' });

    expect(detRes.status).toBe(200);
    expect(detRes.body.route).toBe('deterministic');
    expect(detRes.body.latencyMs).toBeLessThan(15);
    expect(detRes.body.matchedPlaceholders).toEqual({ order_id: 'ORD-7788' });
    expect(detRes.body.answer).toContain('ORD-7788');

    const llmRes = await request(app)
      .post('/api/query')
      .send({ query: 'how do I configure custom SAML attributes for Okta?' });

    expect(llmRes.status).toBe(200);
    expect(llmRes.body.route).toBe('llm');
    expect(llmRes.body.matchedRuleId).toBeNull();
    expect(llmRes.body.estimatedCost).toBeGreaterThan(0);
  });

  it('enforces JWT auth and RBAC on /api/rules', async () => {
    const unauth = await request(app).get('/api/rules');
    expect(unauth.status).toBe(401);

    const viewerGet = await request(app)
      .get('/api/rules')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(viewerGet.status).toBe(200);
    expect(Array.isArray(viewerGet.body.rules)).toBe(true);

    const viewerCreate = await request(app)
      .post('/api/rules')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Blocked', pattern: 'foo', responseTemplate: 'bar' });
    expect(viewerCreate.status).toBe(403);

    const adminCreate = await request(app)
      .post('/api/rules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Custom Greeting',
        pattern: 'hello {user_id}',
        responseTemplate: 'Welcome back, {user_id}!',
        priority: 5,
      });
    expect(adminCreate.status).toBe(201);
    const createdId = adminCreate.body.rule.id;

    // Verify live query hits new rule immediately (cache invalidated)
    const hitNew = await request(app).post('/api/query').send({ query: 'hello dev_42' });
    expect(hitNew.body.route).toBe('deterministic');
    expect(hitNew.body.answer).toBe('Welcome back, dev_42!');

    // Toggle rule inactive -> next query should fall back to LLM
    const toggle = await request(app)
      .patch(`/api/rules/${createdId}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(toggle.status).toBe(200);
    expect(toggle.body.rule.isActive).toBe(false);

    const afterDisable = await request(app).post('/api/query').send({ query: 'hello dev_42' });
    expect(afterDisable.body.route).toBe('llm');

    // Clean up
    const del = await request(app)
      .delete(`/api/rules/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
  });

  it('returns analytics overview and auto-mined rule suggestions', async () => {
    const overview = await request(app).get('/api/analytics/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.totalRequests).toBeGreaterThan(100);
    expect(overview.body.bypassRatePercent).toBeGreaterThan(0);

    const suggestions = await request(app).get('/api/analytics/suggestions');
    expect(suggestions.status).toBe(200);
    expect(Array.isArray(suggestions.body.suggestions)).toBe(true);
    expect(suggestions.body.suggestions.length).toBeGreaterThan(0);
  });
});
