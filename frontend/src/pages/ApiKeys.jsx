import { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import api, { getIngestEndpoint } from '../services/api';
import { useProject } from '../context/ProjectContext';

export default function ApiKeys() {
  const { activeProject } = useProject();

  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [createdKeyData, setCreatedKeyData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState(null);
  const [error, setError] = useState('');

  const ingestUrl = getIngestEndpoint();

  const fetchKeys = useCallback(async () => {
    if (!activeProject?.id) return;

    try {
      const res = await api.get(`/projects/${activeProject.id}/keys`);
      setKeys(res.data?.keys || []);
    } catch (err) {
      console.error('Failed to load API keys:', err);
    } finally {
      setLoading(false);
    }
  }, [activeProject]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchKeys();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchKeys]);

  if (!activeProject) {
    return (
      <div className="h-96 flex flex-col items-center justify-center text-center p-8 rounded-md border border-[#262936] bg-[#161820]">
        <h2 className="text-sm font-semibold text-[#e6e8f0] mb-1">No Project Selected</h2>
        <p className="text-xs text-[#9499ad] max-w-sm">
          Select or create a project to generate and manage ingestion API keys.
        </p>
      </div>
    );
  }

  const handleCreateKey = async (e) => {
    e.preventDefault();
    if (!keyName.trim() || !activeProject?.id) return;

    try {
      setSubmitting(true);
      setError('');
      const res = await api.post(`/projects/${activeProject.id}/keys`, {
        name: keyName.trim(),
      });
      setCreatedKeyData(res.data);
      setKeyName('');
      fetchKeys();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create API key');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeKey = async (keyId) => {
    try {
      await api.delete(`/projects/${activeProject.id}/keys/${keyId}`);
      setConfirmRevokeId(null);
      fetchKeys();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke API key');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#262936]">
        <div>
          <h2 className="text-base font-semibold text-[#e6e8f0]">API Keys</h2>
          <p className="text-xs text-[#9499ad] mt-0.5">
            Bearer tokens hashed with SHA-256 for external telemetry ingestion
          </p>
        </div>

        <button
          onClick={() => {
            setCreatedKeyData(null);
            setError('');
            setCreateModalOpen(true);
          }}
          className="px-3.5 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium transition-colors cursor-pointer"
        >
          + New API Key
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-md border border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171] text-xs">
          {error}
        </div>
      )}

      {/* Keys Table */}
      <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#111218] text-[#9499ad] border-b border-[#262936]">
              <tr>
                <th className="px-4 py-2.5 font-sans font-medium">Name</th>
                <th className="px-4 py-2.5 font-sans font-medium">Status</th>
                <th className="px-4 py-2.5 font-sans font-medium">Created</th>
                <th className="px-4 py-2.5 font-sans font-medium">Last Used</th>
                <th className="px-4 py-2.5 font-sans font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262936]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-[#666b80] font-sans">
                    Loading API keys...
                  </td>
                </tr>
              ) : keys.length > 0 ? (
                keys.map((k) => (
                  <tr key={k.id} className="hover:bg-[#1d202a] transition-colors">
                    <td className="px-4 py-2.5 text-[#e6e8f0] font-sans font-medium">{k.name}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-sm text-[10px] uppercase font-medium ${
                          k.isActive
                            ? 'border border-[#34d399]/35 bg-[#34d399]/10 text-[#34d399]'
                            : 'border border-[#f87171]/35 bg-[#f87171]/10 text-[#f87171]'
                        }`}
                      >
                        {k.isActive ? 'Active' : 'Revoked'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[#9499ad] tabular-nums">
                      {new Date(k.created_at).toLocaleDateString([], { dateStyle: 'short' })}
                    </td>
                    <td className="px-4 py-2.5 text-[#9499ad] tabular-nums">
                      {k.last_used_at
                        ? new Date(k.last_used_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Never'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-sans">
                      {k.isActive &&
                        (confirmRevokeId === k.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleRevokeKey(k.id)}
                              className="px-2 py-0.5 rounded-md bg-[#f87171] text-[#0d0e12] font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmRevokeId(null)}
                              className="px-2 py-0.5 rounded-md border border-[#262936] text-[#9499ad] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmRevokeId(k.id)}
                            className="px-2.5 py-1 rounded-md border border-[#f87171]/35 hover:bg-[#f87171]/10 text-[#f87171] text-xs transition-colors cursor-pointer"
                          >
                            Revoke
                          </button>
                        ))}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-[#666b80] font-sans">
                    No API keys generated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Integration Snippets */}
      <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#262936] bg-[#111218]">
          <h3 className="text-xs font-semibold text-[#e6e8f0]">Integration Guide</h3>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#d4d7e3] block">1. HTTP Ingest (cURL)</span>
            <div className="p-3 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#d4d7e3] text-xs font-mono overflow-x-auto">
              <pre>
{`curl -X POST ${ingestUrl} \\
  -H "Authorization: Bearer <METRICSPULSE_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "endpoint": "/api/checkout",
    "method": "POST",
    "statusCode": 200,
    "responseTime": 142,
    "environment": "production"
  }'`}
              </pre>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#d4d7e3] block">2. Express.js Middleware</span>
            <div className="p-3 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#d4d7e3] text-xs font-mono overflow-x-auto">
              <pre>
{`app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    fetch('${ingestUrl}', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + process.env.METRICSPULSE_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        endpoint: req.route?.path || req.path,
        method: req.method,
        statusCode: res.statusCode,
        responseTime: Date.now() - start,
        environment: process.env.NODE_ENV || 'production'
      })
    }).catch(console.error);
  });
  next();
});`}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Create Key Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-md border border-[#262936] bg-[#161820] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#262936]">
              <h3 className="text-sm font-semibold text-[#e6e8f0]">
                {createdKeyData ? 'API Key Created' : 'New API Key'}
              </h3>
              <button
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close modal"
                className="text-[#9499ad] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdKeyData ? (
              <div className="mt-4 space-y-3.5">
                <div className="p-3 rounded-md border border-[#fbbf24]/35 bg-[#fbbf24]/10 text-[#fbbf24] text-xs">
                  Copy this secret key now. Only its SHA-256 hash is stored and it will not be shown again.
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#d4d7e3] mb-1">Secret API Key</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={createdKeyData.key}
                      className="w-full text-xs px-3 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#34d399] select-all font-mono"
                    />
                    <button
                      onClick={() => copyToClipboard(createdKeyData.key)}
                      className="px-3.5 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium cursor-pointer shrink-0 transition-colors"
                    >
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#262936] flex justify-end">
                  <button
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-1.5 rounded-md bg-[#262936] hover:bg-[#343849] text-[#e6e8f0] text-xs font-medium cursor-pointer transition-colors"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateKey} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#d4d7e3] mb-1">Key Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Production Backend"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-xs focus:outline-hidden focus:border-[#8b5cf6]"
                    autoFocus
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#262936]">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-3.5 py-1.5 rounded-md border border-[#262936] text-[#9499ad] hover:bg-[#1d202a] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {submitting ? 'Generating...' : 'Generate Key'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
