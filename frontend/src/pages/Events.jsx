import { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../services/api';
import { useProject } from '../context/ProjectContext';

const METHODS = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const STATUS_GROUPS = [
  { label: 'All Statuses', value: '' },
  { label: '2xx Success', value: '2xx' },
  { label: '3xx Redirect', value: '3xx' },
  { label: '4xx Client Error', value: '4xx' },
  { label: '5xx Server Error', value: '5xx' },
];
const ENVIRONMENTS = ['all', 'production', 'staging', 'development'];

export default function Events() {
  const { activeProject } = useProject();

  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit] = useState(25);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('ALL');
  const [statusGroup, setStatusGroup] = useState('');
  const [environment, setEnvironment] = useState('all');
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Quick Test Event state
  const [showTestForm, setShowTestForm] = useState(false);
  const [testEndpoint, setTestEndpoint] = useState('/api/v1/orders');
  const [testMethod, setTestMethod] = useState('POST');
  const [testStatus, setTestStatus] = useState(200);
  const [testLatency, setTestLatency] = useState(125);
  const [testEnv, setTestEnv] = useState('production');
  const [sendingTest, setSendingTest] = useState(false);
  const [notice, setNotice] = useState('');

  const fetchEvents = useCallback(async (showSpinner = false) => {
    if (!activeProject?.id) return;

    if (showSpinner) setLoading(true);
    try {
      const params = { limit, offset };
      if (search.trim()) params.search = search.trim();
      if (method !== 'ALL') params.method = method;
      if (statusGroup) params.statusGroup = statusGroup;
      if (environment !== 'all') params.environment = environment;

      const res = await api.get(`/projects/${activeProject.id}/events`, { params });
      setEvents(res.data?.events || []);
      setTotal(res.data?.pagination?.total || 0);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  }, [activeProject, limit, offset, search, method, statusGroup, environment]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEvents(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchEvents]);

  useEffect(() => {
    if (!autoRefresh || !activeProject?.id) return;
    const id = setInterval(fetchEvents, 5000);
    return () => clearInterval(id);
  }, [autoRefresh, activeProject, fetchEvents]);

  const handleSendTestEvent = async (e) => {
    e.preventDefault();
    if (!activeProject?.id) return;

    try {
      setSendingTest(true);
      await api.post(`/projects/${activeProject.id}/events/test`, {
        endpoint: testEndpoint.trim(),
        method: testMethod,
        statusCode: Number(testStatus),
        responseTime: Number(testLatency),
        environment: testEnv,
      });
      setNotice(`Ingested ${testMethod} ${testEndpoint} (${testStatus}, ${testLatency}ms)`);
      setOffset(0);
      await fetchEvents();
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to send test event');
    } finally {
      setSendingTest(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="h-96 flex flex-col items-center justify-center text-center p-8 rounded-md border border-[#262936] bg-[#161820]">
        <h2 className="text-sm font-semibold text-[#e6e8f0] mb-1">No Project Selected</h2>
        <p className="text-xs text-[#9499ad] max-w-sm">
          Select or create a project to view raw ingested API telemetry events.
        </p>
      </div>
    );
  }

  const getMethodBadgeClass = (m) => {
    switch (m?.toUpperCase()) {
      case 'GET': return 'bg-[#60a5fa]/10 text-[#60a5fa] border border-[#60a5fa]/30';
      case 'POST': return 'bg-[#34d399]/10 text-[#34d399] border border-[#34d399]/30';
      case 'PUT':
      case 'PATCH': return 'bg-[#fbbf24]/10 text-[#fbbf24] border border-[#fbbf24]/30';
      case 'DELETE': return 'bg-[#f87171]/10 text-[#f87171] border border-[#f87171]/30';
      default: return 'bg-[#161820] text-[#9499ad] border border-[#262936]';
    }
  };

  const getStatusBadgeClass = (status) => {
    const s = Number(status);
    if (s >= 500) return 'bg-[#f87171]/10 text-[#f87171] border border-[#f87171]/30 font-semibold';
    if (s >= 400) return 'bg-[#fbbf24]/10 text-[#fbbf24] border border-[#fbbf24]/30 font-semibold';
    if (s >= 300) return 'bg-[#60a5fa]/10 text-[#60a5fa] border border-[#60a5fa]/30';
    return 'bg-[#34d399]/10 text-[#34d399] border border-[#34d399]/30';
  };

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#262936]">
        <div>
          <h2 className="text-base font-semibold text-[#e6e8f0]">Live Event Stream</h2>
          <p className="text-xs text-[#9499ad] mt-0.5">
            Filterable telemetry logs ingested from your API services
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#9499ad] mr-1">
            Matches: <span className="text-[#e6e8f0] font-mono tabular-nums">{total.toLocaleString()}</span>
          </span>

          <button
            onClick={() => setShowTestForm(!showTestForm)}
            className="px-3 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium transition-colors cursor-pointer"
          >
            {showTestForm ? 'Hide Test Form' : '+ Send Test Event'}
          </button>

          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 rounded-md border transition-colors cursor-pointer ${
              autoRefresh
                ? 'border-[#34d399]/40 bg-[#34d399]/10 text-[#34d399]'
                : 'border-[#262936] bg-[#161820] text-[#9499ad] hover:text-white'
            }`}
          >
            {autoRefresh ? 'Live: On (5s)' : 'Live: Off'}
          </button>

          <button
            onClick={() => fetchEvents(true)}
            disabled={loading}
            className="px-3 py-1.5 rounded-md bg-[#161820] hover:bg-[#1d202a] border border-[#262936] text-[#e6e8f0] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3.5 py-2 rounded-md border border-[#8b5cf6]/40 bg-[#8b5cf6]/10 text-[#a78bfa] text-xs font-mono">
          {notice}
        </div>
      )}

      {/* Optional Quick Test Event Form */}
      {showTestForm && (
        <form
          onSubmit={handleSendTestEvent}
          className="p-4 rounded-md border border-[#262936] bg-[#161820] grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#9499ad] mb-1">Endpoint</label>
            <input
              type="text"
              value={testEndpoint}
              onChange={(e) => setTestEndpoint(e.target.value)}
              required
              className="w-full px-2.5 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] font-mono text-xs focus:outline-hidden focus:border-[#8b5cf6]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#9499ad] mb-1">Method</label>
            <select
              value={testMethod}
              onChange={(e) => setTestMethod(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-xs"
            >
              {METHODS.filter((m) => m !== 'ALL').map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#9499ad] mb-1">Status</label>
            <input
              type="number"
              min={100}
              max={599}
              value={testStatus}
              onChange={(e) => setTestStatus(e.target.value)}
              required
              className="w-full px-2.5 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#9499ad] mb-1">Latency (ms)</label>
            <input
              type="number"
              min={0}
              value={testLatency}
              onChange={(e) => setTestLatency(e.target.value)}
              required
              className="w-full px-2.5 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] font-mono text-xs"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={testEnv}
              onChange={(e) => setTestEnv(e.target.value)}
              className="flex-1 px-2 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-xs"
            >
              <option value="production">prod</option>
              <option value="staging">staging</option>
              <option value="development">dev</option>
            </select>
            <button
              type="submit"
              disabled={sendingTest}
              className="px-3 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium cursor-pointer disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          placeholder="Search endpoint..."
          value={search}
          onChange={(e) => {
            setOffset(0);
            setSearch(e.target.value);
          }}
          className="flex-1 min-w-48 max-w-xs px-3 py-1.5 rounded-md bg-[#161820] border border-[#262936] text-[#e6e8f0] placeholder-[#666b80] text-xs focus:outline-hidden focus:border-[#8b5cf6]"
        />

        <select
          value={method}
          onChange={(e) => {
            setOffset(0);
            setMethod(e.target.value);
          }}
          className="px-2.5 py-1.5 rounded-md bg-[#161820] border border-[#262936] text-[#e6e8f0] text-xs cursor-pointer"
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {m === 'ALL' ? 'Method: All' : m}
            </option>
          ))}
        </select>

        <select
          value={statusGroup}
          onChange={(e) => {
            setOffset(0);
            setStatusGroup(e.target.value);
          }}
          className="px-2.5 py-1.5 rounded-md bg-[#161820] border border-[#262936] text-[#e6e8f0] text-xs cursor-pointer"
        >
          {STATUS_GROUPS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          value={environment}
          onChange={(e) => {
            setOffset(0);
            setEnvironment(e.target.value);
          }}
          className="px-2.5 py-1.5 rounded-md bg-[#161820] border border-[#262936] text-[#e6e8f0] text-xs cursor-pointer"
        >
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env === 'all' ? 'Env: All' : `Env: ${env}`}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#111218] text-[#9499ad] border-b border-[#262936]">
              <tr>
                <th className="px-4 py-2.5 font-sans font-medium">Timestamp</th>
                <th className="px-4 py-2.5 font-sans font-medium">Method</th>
                <th className="px-4 py-2.5 font-sans font-medium">Endpoint</th>
                <th className="px-4 py-2.5 font-sans font-medium">Status</th>
                <th className="px-4 py-2.5 font-sans font-medium">Latency</th>
                <th className="px-4 py-2.5 font-sans font-medium">Environment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262936]">
              {events.length > 0 ? (
                events.map((evt) => (
                  <tr key={evt.id} className="hover:bg-[#1d202a] transition-colors">
                    <td className="px-4 py-2.5 text-[#9499ad] tabular-nums">
                      {new Date(evt.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' })}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-1.5 py-0.5 rounded-sm text-[10px] uppercase font-medium ${getMethodBadgeClass(evt.method)}`}>
                        {evt.method}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[#e6e8f0] font-medium">{evt.endpoint}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-1.5 py-0.5 rounded-sm text-[11px] tabular-nums ${getStatusBadgeClass(evt.status_code)}`}>
                        {evt.status_code}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[#d4d7e3] tabular-nums">{evt.response_time_ms}ms</td>
                    <td className="px-4 py-2.5 text-[#9499ad]">
                      <span className="px-1.5 py-0.5 rounded-sm bg-[#0d0e12] border border-[#262936] text-[10px] font-sans">
                        {evt.environment}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[#666b80] font-sans">
                    No events match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 bg-[#111218] border-t border-[#262936] flex items-center justify-between text-xs text-[#9499ad]">
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setOffset(Math.max(0, offset - limit))}
              disabled={offset === 0}
              aria-label="Previous page"
              className="p-1.5 rounded-md border border-[#262936] bg-[#161820] hover:bg-[#1d202a] text-[#d4d7e3] disabled:opacity-30 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setOffset(offset + limit)}
              disabled={offset + limit >= total}
              aria-label="Next page"
              className="p-1.5 rounded-md border border-[#262936] bg-[#161820] hover:bg-[#1d202a] text-[#d4d7e3] disabled:opacity-30 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
