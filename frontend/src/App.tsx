import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Route, ShieldCheck } from 'lucide-react';
import { api } from './api/client';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { OverviewCards } from './components/OverviewCards';
import { QueryPlayground } from './components/QueryPlayground';
import { RuleManager } from './components/RuleManager';
import { RuleSuggestions } from './components/RuleSuggestions';
import { AnalyticsOverview, Rule, RuleSuggestion, UserRole } from './types';

export function App() {
  const [token, setToken] = useState<string>('');
  const [role, setRole] = useState<UserRole>('admin');
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [suggestions, setSuggestions] = useState<RuleSuggestion[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const authenticateAs = useCallback(async (targetRole: UserRole) => {
    const creds =
      targetRole === 'admin'
        ? { username: 'admin', password: 'admin123' }
        : { username: 'viewer', password: 'viewer123' };
    const res = await api.login(creds.username, creds.password);
    setToken(res.token);
    setRole(res.user.role);
    return res.token;
  }, []);

  const fetchDashboardData = useCallback(
    async (activeToken?: string) => {
      setRefreshing(true);
      try {
        const authToken = activeToken || token;
        const [ov, sug] = await Promise.all([api.getOverview(), api.getSuggestions()]);
        setOverview(ov);
        setSuggestions(sug.suggestions);

        if (authToken) {
          const r = await api.getRules(authToken);
          setRules(r.rules);
        }
      } finally {
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    (async () => {
      try {
        const initialToken = await authenticateAs('admin');
        await fetchDashboardData(initialToken);
      } catch (err) {
        console.error('Failed to initialize dashboard:', err);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRoleSwitch(nextRole: UserRole) {
    const nextToken = await authenticateAs(nextRole);
    await fetchDashboardData(nextToken);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Route className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">
                SmartRoute AI
              </h1>
              <p className="text-xs text-slate-400">
                Deterministic LLM Fallback &amp; Caching Gateway
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
              <span className="text-slate-400">RBAC Role:</span>
              <select
                value={role}
                onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
                className="bg-transparent font-medium text-slate-100 focus:outline-none"
              >
                <option value="admin" className="bg-slate-900">
                  admin (full access)
                </option>
                <option value="viewer" className="bg-slate-900">
                  viewer (read-only)
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => fetchDashboardData()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        <OverviewCards overview={overview} />

        <QueryPlayground onQueryComplete={() => fetchDashboardData()} />

        <AnalyticsCharts overview={overview} />

        <RuleSuggestions
          suggestions={suggestions}
          token={token}
          role={role}
          onPromoted={() => fetchDashboardData()}
        />

        <RuleManager
          rules={rules}
          token={token}
          role={role}
          onRefresh={() => fetchDashboardData()}
        />
      </main>
    </div>
  );
}

export default App;
