import { useState } from 'react';
import { X } from 'lucide-react';
import api from '../../services/api';
import { useProject } from '../../context/ProjectContext';

const EXAMPLE_PROMPTS = [
  "Which endpoint had the highest error rate?",
  "What is our slowest endpoint?",
  "Show traffic trends over the last 24 hours",
  "Show environment breakdown",
  "List recent 5xx error events",
];

export default function AskAiDrawer({ isOpen, onClose, onRequestCreateProject }) {
  const { activeProject } = useProject();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleAsk = async (queryText) => {
    const q = (queryText !== undefined ? queryText : question).trim();
    if (!q) return;

    if (!activeProject?.id) {
      setError('Select or create a project first before querying telemetry.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setResult(null);

      const res = await api.post(`/projects/${activeProject.id}/analytics/ask`, {
        question: q,
      });

      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to query analytics engine.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 font-sans text-xs">
      <div className="w-full max-w-xl h-full bg-[#111218] border-l border-[#262936] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262936] bg-[#161820]">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-[#e6e8f0]">Ask MetricsPulse</h3>
              <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-[#8b5cf6]/15 text-[#a78bfa] font-mono">
                AI
              </span>
            </div>
            <p className="text-[11px] text-[#666b80] mt-0.5">
              Natural language queries mapped to safe read-only SQL
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1 rounded-md text-[#9499ad] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs text-[#d4d7e3]">
          {!activeProject && (
            <div className="p-3.5 rounded-md border border-[#fbbf24]/30 bg-[#fbbf24]/10 text-[#fbbf24] space-y-2">
              <div className="font-semibold text-xs">No Project Selected</div>
              <p className="text-xs text-[#d4d7e3]">
                Select or create a project so Copilot can query your event history.
              </p>
              {onRequestCreateProject && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestCreateProject();
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  + New Project
                </button>
              )}
            </div>
          )}

          <div className="space-y-2">
            <span className="text-[10px] uppercase tracking-wider text-[#666b80] font-semibold">
              Suggested Prompts
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setQuestion(prompt);
                    handleAsk(prompt);
                  }}
                  className="text-xs px-2.5 py-1.5 rounded-md bg-[#161820] hover:bg-[#1d202a] border border-[#262936] text-[#d4d7e3] hover:text-white transition-colors cursor-pointer text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-md border border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171] text-xs">
              {error}
            </div>
          )}

          {loading && (
            <div className="p-8 rounded-md border border-[#262936] bg-[#161820] text-center space-y-2">
              <div className="w-5 h-5 border-2 border-[#8b5cf6] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-[#9499ad] font-mono">
                Classifying intent and running telemetry query...
              </p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-3">
              <div className="p-4 rounded-md border border-[#262936] bg-[#161820] space-y-2">
                <div className="flex items-center justify-between text-[11px] pb-2 border-b border-[#262936] font-mono">
                  <span className="text-[#a78bfa]">Intent: {result.intent}</span>
                  <span className="text-[#666b80]">{result.source}</span>
                </div>
                <p className="text-[#e6e8f0] text-xs leading-relaxed pt-1">
                  {result.answer}
                </p>
              </div>

              {result.metrics && (
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#666b80] font-semibold">
                    Telemetry Evidence
                  </div>

                  {Array.isArray(result.metrics) ? (
                    <div className="rounded-md border border-[#262936] bg-[#161820] overflow-x-auto">
                      <table className="w-full text-left text-xs font-mono">
                        <thead className="bg-[#111218] text-[#9499ad] border-b border-[#262936]">
                          <tr>
                            <th className="px-3 py-2 font-sans font-medium">Item</th>
                            <th className="px-3 py-2 font-sans font-medium">Requests</th>
                            <th className="px-3 py-2 font-sans font-medium">Errors</th>
                            <th className="px-3 py-2 font-sans font-medium">Latency</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262936]">
                          {result.metrics.map((row, i) => (
                            <tr key={i} className="hover:bg-[#1d202a]">
                              <td className="px-3 py-2 text-[#e6e8f0] font-medium">
                                {row.endpoint || row.environment || row.time || `#${i + 1}`}
                              </td>
                              <td className="px-3 py-2 text-[#d4d7e3] tabular-nums">
                                {row.request_count ?? row.count ?? '-'}
                              </td>
                              <td className="px-3 py-2 text-[#f87171] tabular-nums">
                                {row.error_count ?? '-'}
                              </td>
                              <td className="px-3 py-2 text-[#fbbf24] tabular-nums">
                                {Math.round(row.p95_response_time || row.avg_response_time || row.response_time_ms || 0)}ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-3 rounded-md border border-[#262936] bg-[#0a0b0f] text-xs font-mono">
                      <pre className="text-[#d4d7e3] overflow-x-auto">
                        {JSON.stringify(result.metrics, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-[#262936] bg-[#161820]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder={activeProject ? "Ask about latency spikes, errors, endpoints..." : "Select a project first..."}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] placeholder-[#666b80] text-xs focus:outline-hidden focus:border-[#8b5cf6] transition-colors"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="px-4 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium disabled:opacity-40 transition-colors cursor-pointer"
            >
              Ask
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
