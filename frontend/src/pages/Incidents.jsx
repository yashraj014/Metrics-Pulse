import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useProject } from '../context/ProjectContext';
import AiInvestigationModal from '../components/ai/AiInvestigationModal';

const STATUS_TABS = [
  { label: 'All', value: '' },
  { label: 'Open', value: 'open' },
  { label: 'Acknowledged', value: 'acknowledged' },
  { label: 'Resolved', value: 'resolved' },
];

export default function Incidents() {
  const { activeProject } = useProject();

  const [section, setSection] = useState('incidents'); // 'incidents' | 'alerts'
  const [incidents, setIncidents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [investigatingId, setInvestigatingId] = useState(null);
  const [notice, setNotice] = useState({ type: '', text: '' });

  // Alert Rule form state
  const [alertName, setAlertName] = useState('');
  const [alertType, setAlertType] = useState('error_rate');
  const [alertThreshold, setAlertThreshold] = useState(15);
  const [alertWindow, setAlertWindow] = useState('15 minutes');
  const [creatingAlert, setCreatingAlert] = useState(false);

  const [activeModalData, setActiveModalData] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const showNotice = (text, type = 'info') => {
    setNotice({ text, type });
    setTimeout(() => setNotice({ text: '', type: '' }), 4000);
  };

  const fetchIncidents = useCallback(async (showSpinner = false) => {
    if (!activeProject?.id) return;

    if (showSpinner) setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const [incRes, alertRes] = await Promise.all([
        api.get(`/projects/${activeProject.id}/incidents`, { params }),
        api.get(`/projects/${activeProject.id}/alerts`),
      ]);
      setIncidents(incRes.data?.incidents || []);
      setAlerts(alertRes.data || []);
    } catch (err) {
      console.error('Failed to load incidents:', err);
    } finally {
      setLoading(false);
    }
  }, [activeProject, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIncidents(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchIncidents]);

  if (!activeProject) {
    return (
      <div className="h-96 flex flex-col items-center justify-center text-center p-8 rounded-md border border-[#262936] bg-[#161820]">
        <h2 className="text-sm font-semibold text-[#e6e8f0] mb-1">No Project Selected</h2>
        <p className="text-xs text-[#9499ad] max-w-sm">
          Select or create a project to monitor anomalies, configure alerts, and run AI postmortems.
        </p>
      </div>
    );
  }

  const handleAcknowledge = async (incidentId) => {
    try {
      await api.patch(`/projects/${activeProject.id}/incidents/${incidentId}/acknowledge`);
      showNotice('Incident acknowledged.');
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to acknowledge incident', 'error');
    }
  };

  const handleResolve = async (incidentId) => {
    try {
      await api.patch(`/projects/${activeProject.id}/incidents/${incidentId}/resolve`);
      showNotice('Incident resolved.');
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to resolve incident', 'error');
    }
  };

  const handleInvestigate = async (incident) => {
    try {
      setInvestigatingId(incident.id);
      const res = await api.post(`/projects/${activeProject.id}/incidents/${incident.id}/investigate`);
      setActiveModalData({
        investigation: res.data.investigation,
        incident,
      });
      setIsModalOpen(true);
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to run investigation', 'error');
    } finally {
      setInvestigatingId(null);
    }
  };

  const handleRunAnomalyScan = async () => {
    try {
      setScanning(true);
      const res = await api.post(`/projects/${activeProject.id}/anomalies/detect`, {
        observedMinutes: 15,
        baselineHours: 24,
      });
      showNotice(`Scan completed: ${res.data.detectedCount} anomaly(s) detected.`);
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to run anomaly scan', 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    if (!alertName.trim()) return;

    try {
      setCreatingAlert(true);
      await api.post(`/projects/${activeProject.id}/alerts`, {
        name: alertName.trim(),
        type: alertType,
        threshold: Number(alertThreshold),
        time_window: alertWindow,
      });
      setAlertName('');
      showNotice('Alert rule created.');
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to create alert rule', 'error');
    } finally {
      setCreatingAlert(false);
    }
  };

  const handleToggleAlert = async (alertId) => {
    try {
      await api.patch(`/projects/${activeProject.id}/alerts/${alertId}/toggle`);
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to update alert rule', 'error');
    }
  };

  const handleEvaluateAlert = async (alert) => {
    try {
      const path = alert.type === 'p95_latency' ? 'evaluate-p95' : 'evaluate';
      const res = await api.get(`/projects/${activeProject.id}/alerts/${alert.id}/${path}`);
      showNotice(
        res.data.triggered
          ? `Alert "${alert.name}" triggered an incident.`
          : `Alert "${alert.name}" is healthy (below threshold).`
      );
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Evaluation failed', 'error');
    }
  };

  const handleDeleteAlert = async (alertId) => {
    try {
      await api.delete(`/projects/${activeProject.id}/alerts/${alertId}`);
      showNotice('Alert rule deleted.');
      fetchIncidents();
    } catch (err) {
      showNotice(err.response?.data?.message || 'Failed to delete alert rule', 'error');
    }
  };

  const getSeverityBadge = (severity) => {
    switch (severity?.toLowerCase()) {
      case 'critical': return 'border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171]';
      case 'high': return 'border-[#fbbf24]/40 bg-[#fbbf24]/10 text-[#fbbf24]';
      case 'medium': return 'border-[#8b5cf6]/40 bg-[#8b5cf6]/10 text-[#a78bfa]';
      default: return 'border-[#262936] text-[#9499ad]';
    }
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'open': return 'border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171]';
      case 'acknowledged': return 'border-[#fbbf24]/40 bg-[#fbbf24]/10 text-[#fbbf24]';
      case 'resolved': return 'border-[#34d399]/40 bg-[#34d399]/10 text-[#34d399]';
      default: return 'border-[#262936] text-[#9499ad]';
    }
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#262936]">
        <div>
          <h2 className="text-base font-semibold text-[#e6e8f0]">Incidents & Alert Rules</h2>
          <p className="text-xs text-[#9499ad] mt-0.5">
            Statistical anomaly detection, threshold rules, and AI root-cause reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-[#262936] bg-[#161820] p-0.5">
            <button
              onClick={() => setSection('incidents')}
              className={`px-3 py-1 rounded-sm cursor-pointer transition-colors ${
                section === 'incidents' ? 'bg-[#8b5cf6] text-white font-medium' : 'text-[#9499ad] hover:text-white'
              }`}
            >
              Incidents ({incidents.length})
            </button>
            <button
              onClick={() => setSection('alerts')}
              className={`px-3 py-1 rounded-sm cursor-pointer transition-colors ${
                section === 'alerts' ? 'bg-[#8b5cf6] text-white font-medium' : 'text-[#9499ad] hover:text-white'
              }`}
            >
              Alert Rules ({alerts.length})
            </button>
          </div>

          <button
            onClick={handleRunAnomalyScan}
            disabled={scanning}
            className="px-3 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            {scanning ? 'Scanning...' : 'Detect Anomalies'}
          </button>

          <button
            onClick={() => fetchIncidents(true)}
            disabled={loading}
            className="px-3 py-1.5 rounded-md bg-[#161820] hover:bg-[#1d202a] border border-[#262936] text-[#e6e8f0] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {notice.text && (
        <div
          className={`px-3.5 py-2 rounded-md border text-xs font-mono ${
            notice.type === 'error'
              ? 'border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171]'
              : 'border-[#8b5cf6]/40 bg-[#8b5cf6]/10 text-[#a78bfa]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {section === 'incidents' ? (
        <>
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 border-b border-[#262936] pb-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-[#161820] text-[#e6e8f0] font-medium border border-[#262936]'
                    : 'text-[#9499ad] hover:text-[#e6e8f0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Incidents Feed */}
          <div className="space-y-3">
            {incidents.length > 0 ? (
              incidents.map((inc) => {
                const hasAiReport = !!inc.ai_investigation;
                return (
                  <div
                    key={inc.id}
                    className="rounded-md border border-[#262936] bg-[#161820] p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-1.5 py-0.5 rounded-sm border text-[10px] font-mono uppercase font-semibold ${getSeverityBadge(inc.severity)}`}>
                          {inc.severity}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-sm border text-[10px] font-mono uppercase font-semibold ${getStatusBadge(inc.status)}`}>
                          {inc.status}
                        </span>
                        <span className="text-xs font-mono font-medium text-[#e6e8f0]">
                          {inc.endpoint || 'Project Scope'}
                        </span>
                      </div>

                      <span className="text-[11px] text-[#666b80] font-mono">
                        Started {new Date(inc.started_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h4 className="text-xs font-medium text-[#e6e8f0]">
                        {inc.summary || `Incident detected on ${inc.endpoint || 'API'}`}
                      </h4>
                      {inc.ai_summary && (
                        <p className="text-xs text-[#d4d7e3] bg-[#0d0e12] border border-[#262936] p-2.5 rounded-md leading-relaxed">
                          <span className="text-[#a78bfa] font-mono mr-1.5">[AI]</span>
                          {inc.ai_summary}
                        </p>
                      )}
                    </div>

                    {inc.evidence && (
                      <div className="p-2.5 rounded-md bg-[#0a0b0f] border border-[#262936] font-mono text-[11px] flex flex-wrap gap-4 text-[#9499ad]">
                        <span>Metric: <strong className="text-[#e6e8f0]">{inc.metric || 'telemetry'}</strong></span>
                        {inc.evidence.baseline !== undefined && (
                          <span>Baseline: <strong className="text-[#e6e8f0]">{inc.evidence.baseline}</strong></span>
                        )}
                        {inc.evidence.observed !== undefined && (
                          <span>Observed: <strong className="text-[#fbbf24]">{inc.evidence.observed}</strong></span>
                        )}
                        {inc.evidence.changePercent !== undefined && (
                          <span>Delta: <strong className="text-[#f87171]">+{inc.evidence.changePercent}%</strong></span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#262936]">
                      <div className="flex items-center gap-2">
                        {inc.status === 'open' && (
                          <button
                            onClick={() => handleAcknowledge(inc.id)}
                            className="px-3 py-1.5 rounded-md border border-[#262936] bg-[#1d202a] hover:bg-[#262936] text-[#e6e8f0] text-xs font-medium cursor-pointer transition-colors"
                          >
                            Acknowledge
                          </button>
                        )}

                        {inc.status !== 'resolved' && (
                          <button
                            onClick={() => handleResolve(inc.id)}
                            className="px-3 py-1.5 rounded-md border border-[#34d399]/35 bg-[#34d399]/10 hover:bg-[#34d399]/20 text-[#34d399] text-xs font-medium cursor-pointer transition-colors"
                          >
                            Resolve
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => handleInvestigate(inc)}
                        disabled={investigatingId === inc.id}
                        className="px-3 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {investigatingId === inc.id
                          ? 'Investigating...'
                          : hasAiReport
                          ? 'View Postmortem'
                          : 'Investigate with AI'}
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-10 text-center rounded-md border border-[#262936] bg-[#161820] space-y-1.5">
                <h3 className="text-xs font-semibold text-[#e6e8f0]">No Matching Incidents</h3>
                <p className="text-xs text-[#9499ad] max-w-sm mx-auto">
                  All endpoints are operating within normal statistical baselines.
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Alert Rules Section */
        <div className="space-y-4">
          <form
            onSubmit={handleCreateAlert}
            className="p-4 rounded-md border border-[#262936] bg-[#161820] grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[#9499ad] mb-1">Rule Name</label>
              <input
                type="text"
                placeholder="e.g. Production 5xx Spike"
                value={alertName}
                onChange={(e) => setAlertName(e.target.value)}
                required
                className="w-full px-3 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-xs focus:outline-hidden focus:border-[#8b5cf6]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#9499ad] mb-1">Metric</label>
              <select
                value={alertType}
                onChange={(e) => {
                  setAlertType(e.target.value);
                  setAlertThreshold(e.target.value === 'p95_latency' ? 500 : 15);
                }}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-xs"
              >
                <option value="error_rate">Error Rate (%)</option>
                <option value="p95_latency">P95 Latency (ms)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#9499ad] mb-1">
                Threshold ({alertType === 'error_rate' ? '%' : 'ms'})
              </label>
              <input
                type="number"
                min={1}
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] font-mono text-xs"
              />
            </div>

            <div className="flex gap-2">
              <select
                value={alertWindow}
                onChange={(e) => setAlertWindow(e.target.value)}
                className="flex-1 px-2 py-1.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] text-xs"
              >
                <option value="5 minutes">5m</option>
                <option value="15 minutes">15m</option>
                <option value="1 hour">1h</option>
              </select>
              <button
                type="submit"
                disabled={creatingAlert}
                className="px-3.5 py-1.5 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium cursor-pointer disabled:opacity-50"
              >
                {creatingAlert ? 'Adding...' : 'Add Rule'}
              </button>
            </div>
          </form>

          <div className="rounded-md border border-[#262936] bg-[#161820] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#111218] text-[#9499ad] border-b border-[#262936]">
                  <tr>
                    <th className="px-4 py-2.5 font-sans font-medium">Rule Name</th>
                    <th className="px-4 py-2.5 font-sans font-medium">Condition</th>
                    <th className="px-4 py-2.5 font-sans font-medium">Status</th>
                    <th className="px-4 py-2.5 font-sans font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262936]">
                  {alerts.length > 0 ? (
                    alerts.map((rule) => (
                      <tr key={rule.id} className="hover:bg-[#1d202a]">
                        <td className="px-4 py-2.5 text-[#e6e8f0] font-sans font-medium">{rule.name}</td>
                        <td className="px-4 py-2.5 text-[#d4d7e3]">
                          {rule.type === 'error_rate'
                            ? `error_rate > ${rule.threshold}%`
                            : `p95_latency > ${rule.threshold}ms`}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-sm text-[10px] uppercase ${
                              rule.enabled
                                ? 'border border-[#34d399]/35 bg-[#34d399]/10 text-[#34d399]'
                                : 'border border-[#262936] text-[#666b80]'
                            }`}
                          >
                            {rule.enabled ? 'Enabled' : 'Paused'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-sans space-x-2">
                          <button
                            onClick={() => handleEvaluateAlert(rule)}
                            className="px-2.5 py-1 rounded-md border border-[#262936] hover:bg-[#262936] text-[#d4d7e3] cursor-pointer"
                          >
                            Evaluate
                          </button>
                          <button
                            onClick={() => handleToggleAlert(rule.id)}
                            className="px-2.5 py-1 rounded-md border border-[#262936] hover:bg-[#262936] text-[#a78bfa] cursor-pointer"
                          >
                            {rule.enabled ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            onClick={() => handleDeleteAlert(rule.id)}
                            className="px-2.5 py-1 rounded-md border border-[#f87171]/35 hover:bg-[#f87171]/10 text-[#f87171] cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center py-8 text-[#666b80] font-sans">
                        No alert rules configured yet. Add one above to monitor thresholds automatically.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <AiInvestigationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        investigation={activeModalData?.investigation}
        incident={activeModalData?.incident}
      />
    </div>
  );
}
