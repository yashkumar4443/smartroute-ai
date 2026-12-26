import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticsOverview } from '../types';

interface Props {
  overview: AnalyticsOverview | null;
}

export function AnalyticsCharts({ overview }: Props) {
  const latencyData = overview
    ? [
        {
          route: 'Deterministic Rule',
          latencyMs: overview.medianDeterministicLatencyMs,
        },
        {
          route: 'LLM Fallback',
          latencyMs: overview.medianLlmLatencyMs,
        },
      ]
    : [];

  const volumeData = overview?.timeSeries ?? [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Latency Comparison Bar Chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-100">
            Median Latency Comparison (ms)
          </h3>
          <p className="text-xs text-slate-400">
            Deterministic pattern matching (&lt;15ms) vs. LLM API fallback
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={latencyData} layout="vertical" margin={{ left: 20, right: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis type="number" stroke="#94a3b8" fontSize={12} unit="ms" />
              <YAxis type="category" dataKey="route" stroke="#94a3b8" fontSize={12} width={120} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '0.5rem',
                  color: '#f1f5f9',
                }}
              />
              <Bar dataKey="latencyMs" name="Median Latency (ms)" fill="#6366f1" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Request Volume Split Over Time */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-100">
            Request Volume Split Over Time
          </h3>
          <p className="text-xs text-slate-400">
            Hourly breakdown of deterministic rule hits vs. LLM fallbacks
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={volumeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="bucket" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '0.5rem',
                  color: '#f1f5f9',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="deterministic" name="Deterministic" stackId="a" fill="#10b981" />
              <Bar dataKey="llm" name="LLM Fallback" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
