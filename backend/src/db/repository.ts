import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Pool } from 'pg';
import { env } from '../config/env';
import { CreateRuleInput, RequestLog, Rule, UpdateRuleInput } from '../types';

export interface Repository {
  init(): Promise<void>;
  close(): Promise<void>;
  getRules(): Promise<Rule[]>;
  getActiveRules(): Promise<Rule[]>;
  getRuleById(id: string): Promise<Rule | null>;
  createRule(input: CreateRuleInput): Promise<Rule>;
  updateRule(id: string, input: UpdateRuleInput): Promise<Rule | null>;
  deleteRule(id: string): Promise<boolean>;
  incrementRuleHit(id: string): Promise<void>;
  createLog(log: Omit<RequestLog, 'id'>): Promise<RequestLog>;
  getLogs(limit?: number): Promise<RequestLog[]>;
  getAllLogs(): Promise<RequestLog[]>;
  countRules(): Promise<number>;
  bulkInsertRules(rules: Rule[]): Promise<void>;
  bulkInsertLogs(logs: RequestLog[]): Promise<void>;
}

class PostgresRepository implements Repository {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  public async init(): Promise<void> {
    const schemaPath = path.resolve(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf-8');
    await this.pool.query(sql);
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }

  private mapRule(row: Record<string, unknown>): Rule {
    return {
      id: String(row.id),
      name: String(row.name),
      pattern: String(row.pattern),
      responseTemplate: String(row.response_template),
      isActive: Boolean(row.is_active),
      priority: Number(row.priority),
      hitCount: Number(row.hit_count),
      createdAt: new Date(String(row.created_at)).toISOString(),
      updatedAt: new Date(String(row.updated_at)).toISOString(),
    };
  }

  private mapLog(row: Record<string, unknown>): RequestLog {
    return {
      id: String(row.id),
      query: String(row.query),
      route: row.route === 'deterministic' ? 'deterministic' : 'llm',
      latencyMs: Number(row.latency_ms),
      matchedRuleId: row.matched_rule_id ? String(row.matched_rule_id) : null,
      matchedPlaceholders: (row.matched_placeholders as Record<string, string>) || {},
      estimatedTokens: Number(row.estimated_tokens),
      estimatedCostUsd: Number(row.estimated_cost_usd),
      estimatedCostSavedUsd: Number(row.estimated_cost_saved_usd),
      timestamp: new Date(String(row.timestamp)).toISOString(),
    };
  }

  public async getRules(): Promise<Rule[]> {
    const res = await this.pool.query('SELECT * FROM rules ORDER BY priority ASC, created_at DESC');
    return res.rows.map((r: Record<string, unknown>) => this.mapRule(r));
  }

  public async getActiveRules(): Promise<Rule[]> {
    const res = await this.pool.query(
      'SELECT * FROM rules WHERE is_active = TRUE ORDER BY priority ASC, created_at DESC'
    );
    return res.rows.map((r: Record<string, unknown>) => this.mapRule(r));
  }

  public async getRuleById(id: string): Promise<Rule | null> {
    const res = await this.pool.query('SELECT * FROM rules WHERE id = $1', [id]);
    return res.rows[0] ? this.mapRule(res.rows[0]) : null;
  }

  public async createRule(input: CreateRuleInput): Promise<Rule> {
    const id = `rule_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const res = await this.pool.query(
      `INSERT INTO rules (id, name, pattern, response_template, is_active, priority, hit_count, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $7)
       RETURNING *`,
      [id, input.name, input.pattern, input.responseTemplate, input.isActive ?? true, input.priority ?? 100, now]
    );
    return this.mapRule(res.rows[0]);
  }

  public async updateRule(id: string, input: UpdateRuleInput): Promise<Rule | null> {
    const existing = await this.getRuleById(id);
    if (!existing) return null;

    const res = await this.pool.query(
      `UPDATE rules
       SET name = $2, pattern = $3, response_template = $4, is_active = $5, priority = $6, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        input.name ?? existing.name,
        input.pattern ?? existing.pattern,
        input.responseTemplate ?? existing.responseTemplate,
        input.isActive ?? existing.isActive,
        input.priority ?? existing.priority,
      ]
    );
    return res.rows[0] ? this.mapRule(res.rows[0]) : null;
  }

  public async deleteRule(id: string): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM rules WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  public async incrementRuleHit(id: string): Promise<void> {
    await this.pool.query('UPDATE rules SET hit_count = hit_count + 1 WHERE id = $1', [id]);
  }

  public async createLog(log: Omit<RequestLog, 'id'>): Promise<RequestLog> {
    const id = `log_${crypto.randomUUID().slice(0, 10)}`;
    const res = await this.pool.query(
      `INSERT INTO request_logs
        (id, query, route, latency_ms, matched_rule_id, matched_placeholders, estimated_tokens, estimated_cost_usd, estimated_cost_saved_usd, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        id,
        log.query,
        log.route,
        log.latencyMs,
        log.matchedRuleId,
        JSON.stringify(log.matchedPlaceholders),
        log.estimatedTokens,
        log.estimatedCostUsd,
        log.estimatedCostSavedUsd,
        log.timestamp,
      ]
    );
    return this.mapLog(res.rows[0]);
  }

  public async getLogs(limit = 100): Promise<RequestLog[]> {
    const res = await this.pool.query('SELECT * FROM request_logs ORDER BY timestamp DESC LIMIT $1', [limit]);
    return res.rows.map((r: Record<string, unknown>) => this.mapLog(r));
  }

  public async getAllLogs(): Promise<RequestLog[]> {
    const res = await this.pool.query('SELECT * FROM request_logs ORDER BY timestamp DESC');
    return res.rows.map((r: Record<string, unknown>) => this.mapLog(r));
  }

  public async countRules(): Promise<number> {
    const res = await this.pool.query('SELECT COUNT(*)::int AS count FROM rules');
    return Number(res.rows[0].count);
  }

  public async bulkInsertRules(rules: Rule[]): Promise<void> {
    for (const r of rules) {
      await this.pool.query(
        `INSERT INTO rules (id, name, pattern, response_template, is_active, priority, hit_count, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [r.id, r.name, r.pattern, r.responseTemplate, r.isActive, r.priority, r.hitCount, r.createdAt, r.updatedAt]
      );
    }
  }

  public async bulkInsertLogs(logs: RequestLog[]): Promise<void> {
    for (const l of logs) {
      await this.pool.query(
        `INSERT INTO request_logs
          (id, query, route, latency_ms, matched_rule_id, matched_placeholders, estimated_tokens, estimated_cost_usd, estimated_cost_saved_usd, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          l.id,
          l.query,
          l.route,
          l.latencyMs,
          l.matchedRuleId,
          JSON.stringify(l.matchedPlaceholders),
          l.estimatedTokens,
          l.estimatedCostUsd,
          l.estimatedCostSavedUsd,
          l.timestamp,
        ]
      );
    }
  }
}

interface JsonStoreData {
  rules: Rule[];
  logs: RequestLog[];
}

/**
 * Zero-config local fallback repository (persisted to JSON in dev, in-memory in test).
 */
class LocalRepository implements Repository {
  private data: JsonStoreData = { rules: [], logs: [] };
  private readonly persistPath: string | null;

  constructor(persistToDisk: boolean) {
    this.persistPath = persistToDisk
      ? path.resolve(__dirname, '../../.data/smartroute-db.json')
      : null;
  }

  private save(): void {
    if (!this.persistPath) return;
    const dir = path.dirname(this.persistPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.persistPath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  public async init(): Promise<void> {
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf-8');
        this.data = JSON.parse(raw) as JsonStoreData;
      } catch {
        this.data = { rules: [], logs: [] };
      }
    }
  }

  public async close(): Promise<void> {
    this.save();
  }

  public async getRules(): Promise<Rule[]> {
    return [...this.data.rules].sort((a, b) => a.priority - b.priority);
  }

  public async getActiveRules(): Promise<Rule[]> {
    return this.data.rules
      .filter((r) => r.isActive)
      .sort((a, b) => a.priority - b.priority);
  }

  public async getRuleById(id: string): Promise<Rule | null> {
    return this.data.rules.find((r) => r.id === id) || null;
  }

  public async createRule(input: CreateRuleInput): Promise<Rule> {
    const now = new Date().toISOString();
    const rule: Rule = {
      id: `rule_${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      pattern: input.pattern,
      responseTemplate: input.responseTemplate,
      isActive: input.isActive ?? true,
      priority: input.priority ?? 100,
      hitCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.data.rules.push(rule);
    this.save();
    return rule;
  }

  public async updateRule(id: string, input: UpdateRuleInput): Promise<Rule | null> {
    const idx = this.data.rules.findIndex((r) => r.id === id);
    if (idx === -1) return null;

    const existing = this.data.rules[idx];
    const updated: Rule = {
      ...existing,
      name: input.name ?? existing.name,
      pattern: input.pattern ?? existing.pattern,
      responseTemplate: input.responseTemplate ?? existing.responseTemplate,
      isActive: input.isActive ?? existing.isActive,
      priority: input.priority ?? existing.priority,
      updatedAt: new Date().toISOString(),
    };
    this.data.rules[idx] = updated;
    this.save();
    return updated;
  }

  public async deleteRule(id: string): Promise<boolean> {
    const before = this.data.rules.length;
    this.data.rules = this.data.rules.filter((r) => r.id !== id);
    this.save();
    return this.data.rules.length < before;
  }

  public async incrementRuleHit(id: string): Promise<void> {
    const rule = this.data.rules.find((r) => r.id === id);
    if (rule) {
      rule.hitCount += 1;
      this.save();
    }
  }

  public async createLog(log: Omit<RequestLog, 'id'>): Promise<RequestLog> {
    const entry: RequestLog = {
      id: `log_${crypto.randomUUID().slice(0, 10)}`,
      ...log,
    };
    this.data.logs.unshift(entry);
    // Cap local store at 5,000 logs to keep memory bounded
    if (this.data.logs.length > 5000) {
      this.data.logs = this.data.logs.slice(0, 5000);
    }
    this.save();
    return entry;
  }

  public async getLogs(limit = 100): Promise<RequestLog[]> {
    return this.data.logs.slice(0, limit);
  }

  public async getAllLogs(): Promise<RequestLog[]> {
    return this.data.logs;
  }

  public async countRules(): Promise<number> {
    return this.data.rules.length;
  }

  public async bulkInsertRules(rules: Rule[]): Promise<void> {
    const existingIds = new Set(this.data.rules.map((r) => r.id));
    for (const r of rules) {
      if (!existingIds.has(r.id)) {
        this.data.rules.push(r);
      }
    }
    this.save();
  }

  public async bulkInsertLogs(logs: RequestLog[]): Promise<void> {
    const existingIds = new Set(this.data.logs.map((l) => l.id));
    for (const l of logs) {
      if (!existingIds.has(l.id)) {
        this.data.logs.push(l);
      }
    }
    this.data.logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    this.save();
  }
}

export function createRepository(): Repository {
  if (env.databaseUrl && env.nodeEnv !== 'test') {
    return new PostgresRepository(env.databaseUrl);
  }
  return new LocalRepository(env.nodeEnv !== 'test');
}

export const repository: Repository = createRepository();
