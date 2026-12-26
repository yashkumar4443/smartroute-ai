import { AnalyticsOverview, QueryResponse, Rule, RuleSuggestion, UserRole } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || `Request failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export const api = {
  login(username: string, password: string) {
    return request<{ token: string; user: { username: string; role: UserRole } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  sendQuery(query: string) {
    return request<QueryResponse>('/api/query', {
      method: 'POST',
      body: JSON.stringify({ query }),
    });
  },

  getOverview() {
    return request<AnalyticsOverview>('/api/analytics/overview');
  },

  getSuggestions() {
    return request<{ suggestions: RuleSuggestion[] }>('/api/analytics/suggestions');
  },

  getRules(token: string) {
    return request<{ rules: Rule[] }>('/api/rules', {}, token);
  },

  createRule(
    token: string,
    payload: { name: string; pattern: string; responseTemplate: string; priority?: number; isActive?: boolean }
  ) {
    return request<{ rule: Rule }>(
      '/api/rules',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  updateRule(token: string, id: string, payload: Partial<Rule>) {
    return request<{ rule: Rule }>(
      `/api/rules/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  toggleRule(token: string, id: string) {
    return request<{ rule: Rule }>(
      `/api/rules/${id}/toggle`,
      {
        method: 'PATCH',
      },
      token
    );
  },

  deleteRule(token: string, id: string) {
    return request<{ deleted: boolean }>(
      `/api/rules/${id}`,
      {
        method: 'DELETE',
      },
      token
    );
  },

  testRule(token: string, payload: { pattern: string; responseTemplate: string; query: string }) {
    return request<{ matched: boolean; placeholders: Record<string, string>; renderedResponse: string | null }>(
      '/api/rules/test',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },
};
