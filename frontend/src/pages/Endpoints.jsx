import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useProject } from '../context/ProjectContext';

const TIME_RANGES = [
  { label: '15m', hours: 0.25 },
  { label: '1h', hours: 1 },
  { label: '24h', hours: 24 },
  { label: '7d', hours: 168 },
  { label: '30d', hours: 720 },
  { label: 'All', hours: null },
];

const ENVIRONMENTS = ['all', 'production', 'staging', 'development'];

export default function Endpoints() {
  const { activeProject } = useProject();

  const [endpoints, setEndpoints] = useState([]);
  const [search, setSearch] = useState('');
  const [timeRangeHours, setTimeRangeHours] = useState(24);
  const [environment, setEnvironment] = useState('all');
  const [sortField, setSortField] = useState('p95_response_time');
  const [sortAsc, setSortAsc] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchEndpoints = useCallback(async (showSpinner = false) => {
    if (!activeProject?.id) return;

    if (showSpinner) setLoading(true);
    try {
      const params = {};
      if (timeRangeHours) {
        params.from = new Date(Date.now() - timeRangeHours * 3600 * 1000).toISOString();
      }
      if (environment !== 'all') {
        params.environment = environment;
      }

      const res = await api.get(`/projects/${activeProject.id}/analytics/endpoint`, { params });
      setEndpoints(res.data || []);
    } catch (err) {
      console.error('Failed to load endpoints analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [activeProject, timeRangeHours, environment]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEndpoints(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchEndpoints]);

  if (!activeProject) {
    return (
      <div className="h-96 flex flex-col items-center justify-center text-center p-8 rounded-md border border-[#262936] bg-[#161820]">
        <h2 className="text-sm font-semibold text-[#e6e8f0] mb-1">No Project Selected</h2>
        <p className="text-xs text-[#9499ad] max-w-sm">
          Select or create a project to inspect route latency percentiles and error rates.
        </p>
      </div>
    );
  }

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const sortIndicator = (field) => {
    if (sortField !== field) return '';
    return sortAsc ? ' ↑' : ' ↓';
  };

  const filteredEndpoints = endpoints
    .filter((ep) => ep.endpoint.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let valA = a[sortField] ?? 0;
      let valB = b[sortField] ?? 0;

      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#262936]">
        <div>
          <h2 className="text-base font-semibold text-[#e6e8f0]">Endpoint Analytics</h2>
          <p className="text-xs text-[#9499ad] mt-0.5">
            P95 and P99 latency distribution across captured routes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-[#262936] bg-[#161820] text-[#e6e8f0] text-xs focus:outline-hidden focus:border-[#8b5cf6] cursor-pointer"
          >
            {ENVIRONMENTS.map((env) => (
              <option key={env} value={env} className="bg-[#161820]">
                {env === 'all' ? 'Env: All' : `Env: ${env}`}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-md border border-[#262936] bg-[#161820] p-0.5">
            {TIME_RANGES.map((t, idx) => (
              <button
                key={idx}
                onClick={() => setTimeRangeHours(t.hours)}
                className={`px-2.5 py-1 text-[11px] rounded-sm transition-colors cursor-pointer ${
                  timeRangeHours === t.hours
                    ? 'bg-[#8b5cf6] text-white font-medium'
                    : 'text-[#9499ad] hover:text-[#e6e8f0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => fetchEndpoints(true)}
            disabled={loading}
            className="px-3 py-1.5 rounded-md bg-[#161820] hover:bg-[#1d202a] border border-[#262936] text-[#e6e8f0] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Filter routes (e.g. /api/checkout)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md px-3 py-2 rounded-md bg-[#161820] border border-[#262936] text-[#e6e8f0] placeholder-[#666b80] text-xs focus:outline-hidden focus:border-[#8b5cf6] transition-colors"
        />
        <span className="text-[11px] text-[#9499ad] font-mono">
          {filteredEndpoints.length} of {endpoints.length} routes
        </span>
      </div>

      {/* Table */}
      <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#111218] text-[#9499ad] border-b border-[#262936]">
              <tr>
                <th onClick={() => handleSort('endpoint')} className="px-4 py-2.5 cursor-pointer hover:text-white select-none font-sans font-medium">
                  Route{sortIndicator('endpoint')}
                </th>
                <th onClick={() => handleSort('request_count')} className="px-4 py-2.5 cursor-pointer hover:text-white select-none font-sans font-medium">
                  Requests{sortIndicator('request_count')}
                </th>
                <th onClick={() => handleSort('avg_response_time')} className="px-4 py-2.5 cursor-pointer hover:text-white select-none font-sans font-medium">
                  Avg Latency{sortIndicator('avg_response_time')}
                </th>
                <th onClick={() => handleSort('p95_response_time')} className="px-4 py-2.5 cursor-pointer hover:text-white select-none font-sans font-medium">
                  P95 Latency{sortIndicator('p95_response_time')}
                </th>
                <th onClick={() => handleSort('p99_response_time')} className="px-4 py-2.5 cursor-pointer hover:text-white select-none font-sans font-medium">
                  P99 Latency{sortIndicator('p99_response_time')}
                </th>
                <th onClick={() => handleSort('error_rate')} className="px-4 py-2.5 cursor-pointer hover:text-white select-none font-sans font-medium">
                  Error Rate{sortIndicator('error_rate')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262936]">
              {filteredEndpoints.length > 0 ? (
                filteredEndpoints.map((ep, idx) => (
                  <tr key={idx} className="hover:bg-[#1d202a] transition-colors">
                    <td className="px-4 py-2.5 font-medium text-[#e6e8f0]">{ep.endpoint}</td>
                    <td className="px-4 py-2.5 text-[#d4d7e3] tabular-nums">{ep.request_count}</td>
                    <td className="px-4 py-2.5 text-[#d4d7e3] tabular-nums">
                      {Math.round(Number(ep.avg_response_time || 0))}ms
                    </td>
                    <td className="px-4 py-2.5 text-[#fbbf24] font-semibold tabular-nums">
                      {Math.round(Number(ep.p95_response_time || 0))}ms
                    </td>
                    <td className="px-4 py-2.5 text-[#d4d7e3] tabular-nums">
                      {Math.round(Number(ep.p99_response_time || 0))}ms
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-sm text-[11px] ${
                          Number(ep.error_rate) > 0
                            ? 'bg-[#f87171]/10 text-[#f87171] border border-[#f87171]/30'
                            : 'text-[#666b80]'
                        }`}
                      >
                        {Number(ep.error_rate || 0).toFixed(1)}% ({ep.error_count})
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[#666b80] font-sans">
                    No endpoints match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
