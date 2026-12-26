import { RuleEngine, testRulePattern } from '../src/engine/ruleEngine';
import { Rule } from '../src/types';

const makeRule = (overrides: Partial<Rule>): Rule => ({
  id: 'r1',
  name: 'Test Rule',
  pattern: 'order status {order_id}',
  responseTemplate: 'Order {order_id} is shipped.',
  isActive: true,
  priority: 10,
  hitCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('RuleEngine', () => {
  it('matches typed placeholders and extracts values accurately', () => {
    const engine = new RuleEngine();
    engine.loadRules([
      makeRule({
        id: 'r_order',
        pattern: 'order status {order_id}',
        responseTemplate: 'Order {order_id} is IN TRANSIT.',
      }),
      makeRule({
        id: 'r_pwd',
        pattern: 'reset password for {email}',
        responseTemplate: 'Reset link sent to {email}.',
      }),
    ]);

    const orderMatch = engine.match('  Order Status   ORD-9042? ');
    expect(orderMatch).not.toBeNull();
    expect(orderMatch?.placeholders).toEqual({ order_id: 'ORD-9042' });
    expect(orderMatch?.renderedResponse).toBe('Order ORD-9042 is IN TRANSIT.');

    const emailMatch = engine.match('reset password for alice@acme.io');
    expect(emailMatch).not.toBeNull();
    expect(emailMatch?.placeholders).toEqual({ email: 'alice@acme.io' });
    expect(emailMatch?.renderedResponse).toBe('Reset link sent to alice@acme.io.');
  });

  it('rejects invalid email format for {email} typed placeholder', () => {
    const engine = new RuleEngine();
    engine.loadRules([
      makeRule({
        id: 'r_pwd',
        pattern: 'reset password for {email}',
        responseTemplate: 'Reset link sent to {email}.',
      }),
    ]);

    expect(engine.match('reset password for not-an-email')).toBeNull();
  });

  it('skips inactive rules and respects priority order', () => {
    const engine = new RuleEngine();
    engine.loadRules([
      makeRule({
        id: 'r_low_prio',
        pattern: 'pricing for {plan}',
        responseTemplate: 'Low prio: {plan}',
        priority: 50,
      }),
      makeRule({
        id: 'r_high_prio',
        pattern: 'pricing for {plan}',
        responseTemplate: 'High prio: {plan}',
        priority: 5,
      }),
      makeRule({
        id: 'r_inactive',
        pattern: 'secret command',
        responseTemplate: 'Should not match',
        isActive: false,
        priority: 1,
      }),
    ]);

    const match = engine.match('pricing for enterprise');
    expect(match?.rule.id).toBe('r_high_prio');
    expect(match?.renderedResponse).toBe('High prio: enterprise');
    expect(engine.match('secret command')).toBeNull();
  });

  it('supports ad-hoc pattern testing via testRulePattern', () => {
    const res = testRulePattern(
      'refund {amount:number} for {order_id}',
      'Refunded ${amount} for {order_id}.',
      'refund 49.99 for ORD-555'
    );
    expect(res.matched).toBe(true);
    expect(res.placeholders).toEqual({ amount: '49.99', order_id: 'ORD-555' });
    expect(res.renderedResponse).toBe('Refunded $49.99 for ORD-555.');
  });
});
