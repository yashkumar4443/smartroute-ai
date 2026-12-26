import { Activity, DollarSign, Gauge, Zap } from 'lucide-react';
import { AnalyticsOverview } from '../types';

interface Props {
  overview: AnalyticsOverview | null;
}

export function OverviewCards({ overview }: Props) {
  const cards = [
    {
      label: 'Total Requests',
      value: overview ? overview.totalRequests.toLocaleString() : '—',
      subtext: overview
        ? `${overview.deterministicHits} deterministic · ${overview.llmFallbacks} LLM`
        : 'Loading traffic...',
      icon: Activity,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      label: 'LLM Bypass Rate',
      value: overview ? `${overview.bypassRatePercent}%` : '—',
      subtext: 'Queries served without LLM API',
      icon: Zap,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Median Latency (Det vs LLM)',
      value: overview
        ? `${overview.medianDeterministicLatencyMs}ms vs ${overview.medianLlmLatencyMs}ms`
        : '—',
      subtext:
        overview && overview.medianDeterministicLatencyMs > 0
          ? `${Math.round(overview.medianLlmLatencyMs / overview.medianDeterministicLatencyMs)}x faster on rule hit`
          : 'Sub-15ms deterministic SLA',
      icon: Gauge,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Est. Token Cost Saved',
      value: overview ? `$${overview.totalCostSavedUsd.toFixed(4)}` : '—',
      subtext: overview ? `LLM spend: $${overview.totalLlmCostUsd.toFixed(4)}` : 'Calculating...',
      icon: DollarSign,
      accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm transition hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <span className={`rounded-lg border p-2 ${card.accent}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-100">
              {card.value}
            </div>
            <p className="mt-1 text-xs text-slate-400">{card.subtext}</p>
          </div>
        );
      })}
    </div>
  );
}
