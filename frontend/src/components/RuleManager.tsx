import { FormEvent, useState } from 'react';
import { Edit2, FlaskConical, Plus, Power, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { Rule, UserRole } from '../types';

interface Props {
  rules: Rule[];
  token: string;
  role: UserRole;
  onRefresh: () => void;
}

export function RuleManager({ rules, token, role, onRefresh }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState('');
  const [responseTemplate, setResponseTemplate] = useState('');
  const [priority, setPriority] = useState(50);

  const [testQuery, setTestQuery] = useState('');
  const [testResult, setTestResult] = useState<{
    matched: boolean;
    placeholders: Record<string, string>;
    renderedResponse: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = role === 'admin';

  function openCreate() {
    setEditingRule(null);
    setName('');
    setPattern('');
    setResponseTemplate('');
    setPriority(50);
    setTestQuery('');
    setTestResult(null);
    setError(null);
    setShowForm(true);
  }

  function openEdit(rule: Rule) {
    setEditingRule(rule);
    setName(rule.name);
    setPattern(rule.pattern);
    setResponseTemplate(rule.responseTemplate);
    setPriority(rule.priority);
    setTestQuery('');
    setTestResult(null);
    setError(null);
    setShowForm(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setError(null);
    try {
      if (editingRule) {
        await api.updateRule(token, editingRule.id, {
          name,
          pattern,
          responseTemplate,
          priority,
        });
      } else {
        await api.createRule(token, {
          name,
          pattern,
          responseTemplate,
          priority,
          isActive: true,
        });
      }
      setShowForm(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save rule');
    }
  }

  async function handleTest() {
    if (!pattern || !responseTemplate || !testQuery) return;
    try {
      const res = await api.testRule(token, { pattern, responseTemplate, query: testQuery });
      setTestResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test failed');
    }
  }

  async function handleToggle(id: string) {
    if (!isAdmin) return;
    await api.toggleRule(token, id);
    onRefresh();
  }

  async function handleDelete(id: string) {
    if (!isAdmin) return;
    await api.deleteRule(token, id);
    onRefresh();
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Deterministic Rule Manager ({rules.length})
          </h3>
          <p className="text-xs text-slate-400">
            Typed placeholders like <code className="text-indigo-300">{'{order_id}'}</code>,{' '}
            <code className="text-indigo-300">{'{email}'}</code>, and{' '}
            <code className="text-indigo-300">{'{plan}'}</code> are matched in &lt;15ms
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New Rule
          </button>
        ) : (
          <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-400">
            Viewer Mode (Read-Only)
          </span>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="mb-5 space-y-3 rounded-lg border border-indigo-500/30 bg-slate-950 p-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              {editingRule ? `Edit Rule: ${editingRule.name}` : 'Create Deterministic Rule'}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
          </div>

          {error && (
            <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Rule Name (e.g., Refund Policy)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Pattern (e.g., refund order {order_id})"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min={1}
              max={999}
              placeholder="Priority (lower = first)"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <textarea
            required
            rows={2}
            placeholder="Response Template (e.g., Refund for {order_id} has been initiated.)"
            value={responseTemplate}
            onChange={(e) => setResponseTemplate(e.target.value)}
            className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
          />

          {/* Ad-hoc Rule Tester */}
          <div className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-slate-900/60 p-2.5">
            <FlaskConical className="h-3.5 w-3.5 text-cyan-400" />
            <input
              type="text"
              placeholder="Test query against this pattern..."
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleTest}
              className="rounded bg-slate-800 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-slate-700"
            >
              Test Pattern
            </button>
            {testResult && (
              <span
                className={`text-xs font-medium ${
                  testResult.matched ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {testResult.matched
                  ? `Matched! → "${testResult.renderedResponse}"`
                  : 'No match'}
              </span>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              {editingRule ? 'Update Rule' : 'Save Rule'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="pb-2.5 font-medium">Status</th>
              <th className="pb-2.5 font-medium">Rule Name</th>
              <th className="pb-2.5 font-medium">Pattern</th>
              <th className="pb-2.5 font-medium">Hits</th>
              <th className="pb-2.5 font-medium">Priority</th>
              {isAdmin && <th className="pb-2.5 text-right font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rules.map((rule) => (
              <tr key={rule.id} className="hover:bg-slate-800/30">
                <td className="py-3 pr-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      rule.isActive
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-700/50 text-slate-400'
                    }`}
                  >
                    {rule.isActive ? 'Active' : 'Paused'}
                  </span>
                </td>
                <td className="py-3 pr-3 font-medium text-slate-200">{rule.name}</td>
                <td className="py-3 pr-3 font-mono text-indigo-300">{rule.pattern}</td>
                <td className="py-3 pr-3 text-slate-300">{rule.hitCount}</td>
                <td className="py-3 pr-3 text-slate-400">{rule.priority}</td>
                {isAdmin && (
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Toggle Active/Inactive"
                        onClick={() => handleToggle(rule.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Edit Rule"
                        onClick={() => openEdit(rule)}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-400"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete Rule"
                        onClick={() => handleDelete(rule.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
