import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import api from '../services/api';
import { useProject } from '../context/ProjectContext';
import CreateProjectModal from '../components/common/CreateProjectModal';

const TIME_RANGES = [
  { label: 'Last 15m', value: '15m', hours: 0.25 },
  { label: 'Last 1h', value: '1h', hours: 1 },
  { label: 'Last 24h', value: '24h', hours: 24 },
  { label: 'Last 7d', value: '7d', hours: 168 },
  { label: 'Last 30d', value: '30d', hours: 720 },
  { label: 'All Time', value: 'all', hours: null },
];

const ENVIRONMENTS = ['all', 'production', 'staging', 'development'];

const REFRESH_INTERVALS = [
  { label: 'Auto: Off', ms: 0 },
  { label: 'Auto: 5s', ms: 5000 },
  { label: 'Auto: 15s', ms: 15000 },
  { label: 'Auto: 30s', ms: 30000 },
];

export default function Dashboard() {
  const { activeProject } = useProject();

  const [timeRange, setTimeRange] = useState('24h');
  const [environment, setEnvironment] = useState('all');
  const [refreshMs, setRefreshMs] = useState(0);
  const [chartMode, setChartMode] = useState('traffic'); // 'traffic' | 'latency'

  const [summary, setSummary] = useState(null);
  const [timeseries, setTimeseries] = useState([]);
  const [endpoints, setEndpoints] = useState([]);
  const [envBreakdown, setEnvBreakdown] = useState([]);
  const [incidents, setIncidents] = useState([]);

  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [notice, setNotice] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const fetchDashboardData = useCallback(async (showSpinner = false) => {
    if (!activeProject?.id) return;

    if (showSpinner) setLoading(true);
    try {
      const selected = TIME_RANGES.find((t) => t.value === timeRange);
      const params = {};
      if (selected && selected.hours) {
        params.from = new Date(Date.now() - selected.hours * 3600 * 1000).toISOString();
      }
      if (environment !== 'all') {
        params.environment = environment;
      }

      const [summaryRes, timeseriesRes, endpointsRes, envRes, incidentsRes] = await Promise.all([
        api.get(`/projects/${activeProject.id}/analytics/summary`, { params }),
        api.get(`/projects/${activeProject.id}/analytics/timeseries`, { params }),
        api.get(`/projects/${activeProject.id}/analytics/endpoint`, { params }),
        api.get(`/projects/${activeProject.id}/analytics/environment`, {
          params: params.from ? { from: params.from } : {},
        }),
        api.get(`/projects/${activeProject.id}/incidents?status=open`),
      ]);

      setSummary(summaryRes.data);
      setTimeseries(timeseriesRes.data || []);
      setEndpoints(endpointsRes.data || []);
      setEnvBreakdown(envRes.data || []);
      setIncidents(incidentsRes.data?.incidents || []);
    } catch (err) {
      console.error('Failed to load dashboard metrics:', err);
    } finally {
      setLoading(false);
    }
  }, [activeProject, timeRange, environment]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDashboardData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!refreshMs || !activeProject?.id) return;
    const id = setInterval(fetchDashboardData, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs, activeProject, fetchDashboardData]);

  const handleSimulate = async (scenario) => {
    if (!activeProject?.id) return;
    try {
      setSimulating(true);
      setNotice('');
      const res = await api.post(`/projects/${activeProject.id}/events/simulate`, {
        scenario,
        environment: environment === 'all' ? 'production' : environment,
      });
      setNotice(res.data?.message || `Simulated ${scenario} traffic.`);
      await fetchDashboardData();
      setTimeout(() => setNotice(''), 3500);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to simulate traffic');
    } finally {
      setSimulating(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="h-96 flex flex-col items-center justify-center text-center p-8 rounded-md border border-[#262936] bg-[#161820]">
        <h2 className="text-sm font-semibold text-[#e6e8f0] mb-1">No Project Selected</h2>
        <p className="text-xs text-[#9499ad] max-w-sm mb-4">
          Select or create a project to view API traffic, latency percentiles, and live incidents.
        </p>
        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-4 py-2 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium transition-colors cursor-pointer"
        >
          + New Project
        </button>

        <CreateProjectModal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
        />
      </div>
    );
  }

  const totalRequests = summary?.total_requests || 0;
  const errorRate = summary?.error_rate !== undefined ? Number(summary.error_rate).toFixed(1) : '0.0';
  const avgLatency = summary?.avg_response_time !== null && summary?.avg_response_time !== undefined
    ? Math.round(Number(summary.avg_response_time))
    : 0;
  const p95Latency = summary?.p95_response_time !== null && summary?.p95_response_time !== undefined
    ? Math.round(Number(summary.p95_response_time))
    : 0;

  const formattedTimeseries = timeseries.map((t) => {
    const d = new Date(t.time);
    const timeLabel = t.granularity === 'day'
      ? d.toLocaleDateString([], { month: 'short', day: 'numeric' })
      : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return {
      ...t,
      avg_ms: t.avg_response_time ? Math.round(Number(t.avg_response_time)) : 0,
      timeLabel,
    };
  });

  const slowestEndpoints = [...endpoints]
    .sort((a, b) => Number(b.p95_response_time || 0) - Number(a.p95_response_time || 0))
    .slice(0, 5);

  return (
    <div className="space-y-5 text-xs font-sans">
      {/* Header & Dynamic Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#262936]">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#e6e8f0] tracking-tight">
              {activeProject.name}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-[#34d399]/30 bg-[#34d399]/10 text-[#34d399] text-[10px] font-mono">
              <span className={`w-1.5 h-1.5 rounded-full bg-[#34d399] ${refreshMs ? 'animate-pulse' : ''}`} />
              {refreshMs ? 'POLLING' : 'READY'}
            </span>
          </div>
          <p className="text-xs text-[#9499ad] mt-0.5">
            {activeProject.description || 'Real-time API telemetry, latency percentiles, and anomaly monitoring'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Simulate Traffic Selector */}
          <div className="flex items-center rounded-md border border-[#262936] bg-[#161820] p-0.5">
            <span className="px-2 text-[10px] uppercase tracking-wider text-[#666b80] font-medium">
              Simulate
            </span>
            <button
              onClick={() => handleSimulate('healthy')}
              disabled={simulating}
              className="px-2 py-1 text-[11px] rounded-sm text-[#34d399] hover:bg-[#1d202a] transition-colors cursor-pointer disabled:opacity-50"
            >
              Healthy
            </button>
            <button
              onClick={() => handleSimulate('latency_spike')}
              disabled={simulating}
              className="px-2 py-1 text-[11px] rounded-sm text-[#fbbf24] hover:bg-[#1d202a] transition-colors cursor-pointer disabled:opacity-50"
            >
              Latency Spike
            </button>
            <button
              onClick={() => handleSimulate('error_surge')}
              disabled={simulating}
              className="px-2 py-1 text-[11px] rounded-sm text-[#f87171] hover:bg-[#1d202a] transition-colors cursor-pointer disabled:opacity-50"
            >
              Error Surge
            </button>
          </div>

          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            aria-label="Filter environment"
            className="px-2.5 py-1.5 rounded-md border border-[#262936] bg-[#161820] text-[#e6e8f0] text-xs focus:outline-hidden focus:border-[#8b5cf6] cursor-pointer"
          >
            {ENVIRONMENTS.map((env) => (
              <option key={env} value={env} className="bg-[#161820]">
                {env === 'all' ? 'Env: All' : `Env: ${env}`}
              </option>
            ))}
          </select>

          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            aria-label="Select time range"
            className="px-2.5 py-1.5 rounded-md border border-[#262936] bg-[#161820] text-[#e6e8f0] text-xs focus:outline-hidden focus:border-[#8b5cf6] cursor-pointer"
          >
            {TIME_RANGES.map((t) => (
              <option key={t.value} value={t.value} className="bg-[#161820]">
                {t.label}
              </option>
            ))}
          </select>

          <select
            value={refreshMs}
            onChange={(e) => setRefreshMs(Number(e.target.value))}
            aria-label="Auto refresh interval"
            className="px-2.5 py-1.5 rounded-md border border-[#262936] bg-[#161820] text-[#e6e8f0] text-xs focus:outline-hidden focus:border-[#8b5cf6] cursor-pointer"
          >
            {REFRESH_INTERVALS.map((r) => (
              <option key={r.ms} value={r.ms} className="bg-[#161820]">
                {r.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchDashboardData(true)}
            disabled={loading}
            className="px-3 py-1.5 rounded-md bg-[#161820] hover:bg-[#1d202a] border border-[#262936] text-[#e6e8f0] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3.5 py-2 rounded-md border border-[#8b5cf6]/40 bg-[#8b5cf6]/10 text-[#a78bfa] text-xs font-mono">
          {notice}
        </div>
      )}

      {/* Active Incident Alert Banner */}
      {incidents.length > 0 && (
        <div className="p-3.5 rounded-md border border-[#fbbf24]/30 bg-[#fbbf24]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-[#fbbf24] block">
              {incidents.length} Open Incident{incidents.length > 1 ? 's' : ''} Detected
            </span>
            <span className="text-xs text-[#d4d7e3]">
              {incidents[0].summary || `Degradation detected on ${incidents[0].endpoint}`}
            </span>
          </div>
          <Link
            to="/incidents"
            className="px-3 py-1.5 rounded-md bg-[#fbbf24] hover:bg-[#f59e0b] text-[#0d0e12] text-xs font-semibold transition-colors shrink-0 text-center"
          >
            Open Incidents
          </Link>
        </div>
      )}

      {/* 4 Clean Obsidian Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-md border border-[#262936] bg-[#161820] p-4">
          <div className="text-[11px] text-[#9499ad] font-medium">Total Requests</div>
          <div className="text-2xl font-semibold font-mono text-[#e6e8f0] tabular-nums mt-1.5">
            {totalRequests.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#666b80] font-mono mt-1">
            {summary?.success_count || 0} healthy (2xx/3xx)
          </div>
        </div>

        <div className="rounded-md border border-[#262936] bg-[#161820] p-4">
          <div className="text-[11px] text-[#9499ad] font-medium">Error Rate</div>
          <div
            className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
              Number(errorRate) > 5 ? 'text-[#f87171]' : 'text-[#34d399]'
            }`}
          >
            {errorRate}%
          </div>
          <div className="text-[11px] text-[#666b80] font-mono mt-1">
            {summary?.error_count || 0} failed calls
          </div>
        </div>

        <div className="rounded-md border border-[#262936] bg-[#161820] p-4">
          <div className="text-[11px] text-[#9499ad] font-medium">Mean Latency</div>
          <div className="text-2xl font-semibold font-mono text-[#e6e8f0] tabular-nums mt-1.5">
            {avgLatency} <span className="text-xs font-normal text-[#666b80]">ms</span>
          </div>
          <div className="text-[11px] text-[#666b80] font-mono mt-1">
            P50 median: {summary?.p50_response_time ? Math.round(Number(summary.p50_response_time)) : 0}ms
          </div>
        </div>

        <div className="rounded-md border border-[#262936] bg-[#161820] p-4">
          <div className="text-[11px] text-[#9499ad] font-medium">P95 Latency</div>
          <div className="text-2xl font-semibold font-mono text-[#a78bfa] tabular-nums mt-1.5">
            {p95Latency} <span className="text-xs font-normal text-[#666b80]">ms</span>
          </div>
          <div className="text-[11px] text-[#666b80] font-mono mt-1">
            P99 tail: {summary?.p99_response_time ? Math.round(Number(summary.p99_response_time)) : 0}ms
          </div>
        </div>
      </div>

      {/* Charts & Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Timeseries Panel */}
        <div className="lg:col-span-2 rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#262936] bg-[#111218] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#e6e8f0]">
              {chartMode === 'traffic' ? 'Traffic & Errors Over Time' : 'Average Latency (ms)'}
            </h3>

            <div className="flex items-center gap-3">
              <div className="flex rounded-md border border-[#262936] bg-[#0d0e12] p-0.5 text-[11px]">
                <button
                  onClick={() => setChartMode('traffic')}
                  className={`px-2 py-0.5 rounded-sm cursor-pointer transition-colors ${
                    chartMode === 'traffic' ? 'bg-[#8b5cf6] text-white' : 'text-[#9499ad] hover:text-white'
                  }`}
                >
                  Traffic
                </button>
                <button
                  onClick={() => setChartMode('latency')}
                  className={`px-2 py-0.5 rounded-sm cursor-pointer transition-colors ${
                    chartMode === 'latency' ? 'bg-[#8b5cf6] text-white' : 'text-[#9499ad] hover:text-white'
                  }`}
                >
                  Latency
                </button>
              </div>
            </div>
          </div>

          <div className="p-4">
            <div className="h-64 w-full">
              {formattedTimeseries.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'traffic' ? (
                    <AreaChart data={formattedTimeseries}>
                      <XAxis
                        dataKey="timeLabel"
                        stroke="#666b80"
                        fontSize={10}
                        tickLine={false}
                        axisLine={{ stroke: '#262936' }}
                      />
                      <YAxis
                        stroke="#666b80"
                        fontSize={10}
                        tickLine={false}
                        axisLine={{ stroke: '#262936' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111218',
                          borderColor: '#262936',
                          borderRadius: '6px',
                          fontSize: '11px',
                          color: '#e6e8f0',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="request_count"
                        stroke="#8b5cf6"
                        strokeWidth={1.75}
                        fill="#8b5cf6"
                        fillOpacity={0.14}
                        name="Requests"
                      />
                      <Area
                        type="monotone"
                        dataKey="error_count"
                        stroke="#f87171"
                        strokeWidth={1.75}
                        fill="#f87171"
                        fillOpacity={0.18}
                        name="Errors"
                      />
                    </AreaChart>
                  ) : (
                    <AreaChart data={formattedTimeseries}>
                      <XAxis
                        dataKey="timeLabel"
                        stroke="#666b80"
                        fontSize={10}
                        tickLine={false}
                        axisLine={{ stroke: '#262936' }}
                      />
                      <YAxis
                        stroke="#666b80"
                        fontSize={10}
                        tickLine={false}
                        axisLine={{ stroke: '#262936' }}
                        unit="ms"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111218',
                          borderColor: '#262936',
                          borderRadius: '6px',
                          fontSize: '11px',
                          color: '#e6e8f0',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="avg_ms"
                        stroke="#fbbf24"
                        strokeWidth={1.75}
                        fill="#fbbf24"
                        fillOpacity={0.14}
                        name="Avg Latency (ms)"
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2.5">
                  <span className="text-[#666b80] text-xs">
                    No telemetry recorded in this window yet.
                  </span>
                  <button
                    onClick={() => handleSimulate('healthy')}
                    disabled={simulating}
                    className="px-3 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {simulating ? 'Simulating...' : 'Generate Sample Traffic'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Status Codes & Environment Distribution */}
        <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden flex flex-col justify-between">
          <div className="px-4 py-2.5 border-b border-[#262936] bg-[#111218]">
            <h3 className="text-xs font-semibold text-[#e6e8f0]">Status Distribution</h3>
          </div>

          <div className="p-4 space-y-3">
            {[
              { label: '2xx Success', count: summary?.status_codes?.status_2xx || 0, color: '#34d399' },
              { label: '3xx Redirect', count: summary?.status_codes?.status_3xx || 0, color: '#60a5fa' },
              { label: '4xx Client Error', count: summary?.status_codes?.status_4xx || 0, color: '#fbbf24' },
              { label: '5xx Server Error', count: summary?.status_codes?.status_5xx || 0, color: '#f87171' },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span style={{ color: item.color }}>{item.label}</span>
                  <span className="text-[#e6e8f0] tabular-nums">{item.count}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0a0b0f] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      backgroundColor: item.color,
                      width: `${totalRequests > 0 ? (item.count / totalRequests) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}

            {envBreakdown.length > 0 && (
              <div className="pt-3 border-t border-[#262936] space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[#666b80] font-semibold">
                  Environments
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {envBreakdown.map((env) => (
                    <span
                      key={env.environment}
                      className="px-2 py-0.5 rounded-sm bg-[#0d0e12] border border-[#262936] text-[11px] font-mono text-[#d4d7e3]"
                    >
                      {env.environment}: {env.request_count}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#262936] bg-[#111218] text-[11px] text-[#9499ad] flex justify-between">
            <span>Availability</span>
            <span className="font-mono text-[#34d399] font-semibold">
              {totalRequests > 0 ? (((summary?.success_count || 0) / totalRequests) * 100).toFixed(1) : '100.0'}%
            </span>
          </div>
        </div>
      </div>

      {/* Slowest Endpoints Table */}
      <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#262936] bg-[#111218] flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#e6e8f0]">Slowest Endpoints (P95)</h3>
          <Link to="/endpoints" className="text-xs text-[#a78bfa] hover:underline font-medium">
            View all
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#111218] text-[#9499ad] border-b border-[#262936]">
              <tr>
                <th className="px-4 py-2 font-sans font-medium">Endpoint</th>
                <th className="px-4 py-2 font-sans font-medium">Calls</th>
                <th className="px-4 py-2 font-sans font-medium">Avg</th>
                <th className="px-4 py-2 font-sans font-medium">P95</th>
                <th className="px-4 py-2 font-sans font-medium">Error Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262936]">
              {slowestEndpoints.length > 0 ? (
                slowestEndpoints.map((ep, idx) => (
                  <tr key={idx} className="hover:bg-[#1d202a] transition-colors">
                    <td className="px-4 py-2.5 text-[#e6e8f0] font-medium">{ep.endpoint}</td>
                    <td className="px-4 py-2.5 text-[#d4d7e3] tabular-nums">{ep.request_count}</td>
                    <td className="px-4 py-2.5 text-[#d4d7e3] tabular-nums">
                      {Math.round(Number(ep.avg_response_time || 0))}ms
                    </td>
                    <td className="px-4 py-2.5 text-[#fbbf24] font-semibold tabular-nums">
                      {Math.round(Number(ep.p95_response_time || 0))}ms
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-sm text-[11px] ${
                          Number(ep.error_rate) > 0
                            ? 'bg-[#f87171]/10 text-[#f87171] border border-[#f87171]/30'
                            : 'text-[#666b80]'
                        }`}
                      >
                        {Number(ep.error_rate || 0).toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-[#666b80] font-sans">
                    No endpoint calls recorded in this window.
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
