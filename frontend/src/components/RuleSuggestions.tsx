import { useState } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { RuleSuggestion, UserRole } from '../types';

interface Props {
  suggestions: RuleSuggestion[];
  token: string;
  role: UserRole;
  onPromoted: () => void;
}

export function RuleSuggestions({ suggestions, token, role, onPromoted }: Props) {
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const isAdmin = role === 'admin';

  async function handlePromote(suggestion: RuleSuggestion) {
    if (!isAdmin) return;
    setPromotingId(suggestion.id);
    try {
      await api.createRule(token, {
        name: `Auto-Mined: ${suggestion.suggestedPattern.slice(0, 36)}`,
        pattern: suggestion.suggestedPattern,
        responseTemplate: suggestion.suggestedResponseTemplate,
        priority: 45,
        isActive: true,
      });
      onPromoted();
    } finally {
      setPromotingId(null);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Lightbulb className="h-4 w-4 text-amber-400" />
          Auto-Mined Rule Suggestions
        </h3>
        <p className="text-xs text-slate-400">
          Repeated LLM fallback clusters detected automatically. Promote to deterministic rules in one click.
        </p>
      </div>

      {suggestions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
          No repeated uncovered LLM fallback clusters detected yet.
        </div>
      ) : (
        <div className="space-y-3">
          {suggestions.map((sug) => (
            <div
              key={sug.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/80 p-3.5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-xs text-indigo-300">
                    {sug.suggestedPattern}
                  </code>
                  <span className="text-xs text-slate-400">
                    {sug.occurrences} fallbacks · avg {sug.avgLatencyMs}ms
                  </span>
                  <span className="text-xs font-medium text-emerald-400">
                    ~${sug.estimatedMonthlySavingsUsd.toFixed(2)}/mo est. savings
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Samples: {sug.sampleQueries.map((q) => `"${q}"`).join(', ')}
                </p>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  disabled={promotingId === sug.id}
                  onClick={() => handlePromote(sug)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {promotingId === sug.id ? 'Promoting...' : 'Promote to Rule'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
