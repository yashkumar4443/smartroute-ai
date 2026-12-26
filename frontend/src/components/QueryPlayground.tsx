import { FormEvent, useState } from 'react';
import { Cpu, Send, Sparkles, Zap } from 'lucide-react';
import { api } from '../api/client';
import { QueryResponse } from '../types';

interface Props {
  onQueryComplete: () => void;
}

const PRESET_QUERIES = [
  'order status ORD-1042',
  'reset password for alice@acme.io',
  'pricing for enterprise',
  'how to configure saml sso for okta',
];

export function QueryPlayground({ onQueryComplete }: Props) {
  const [query, setQuery] = useState('order status ORD-1042');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.sendQuery(query);
      setResult(res);
      onQueryComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Query failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Live Query Playground
          </h3>
          <p className="text-xs text-slate-400">
            Test deterministic rule matching (&lt;15ms) vs. LLM fallback routing in real time
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_QUERIES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setQuery(preset)}
              className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 transition hover:border-indigo-500 hover:text-white"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter a user query (e.g., order status ORD-9921)..."
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {loading ? 'Routing...' : 'Send Query'}
        </button>
      </form>

      {error && (
        <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/90 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {result.route === 'deterministic' ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                <Zap className="h-3.5 w-3.5" />
                Deterministic Rule Hit
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                <Cpu className="h-3.5 w-3.5" />
                LLM Fallback
              </span>
            )}
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-mono text-slate-200">
              {result.latencyMs} ms
            </span>
            {result.matchedRuleName && (
              <span className="text-xs text-slate-400">
                Rule: <strong className="text-slate-200">{result.matchedRuleName}</strong>
              </span>
            )}
            {result.estimatedCostSaved > 0 && (
              <span className="text-xs text-emerald-400">
                Saved ${result.estimatedCostSaved.toFixed(5)}
              </span>
            )}
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{result.answer}</p>

          {Object.keys(result.matchedPlaceholders).length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2.5">
              <span className="text-xs text-slate-400">Extracted Placeholders:</span>
              {Object.entries(result.matchedPlaceholders).map(([k, v]) => (
                <span
                  key={k}
                  className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 font-mono text-xs text-indigo-300"
                >
                  {k}=&quot;{v}&quot;
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
