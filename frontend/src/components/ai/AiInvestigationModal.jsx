import { X } from 'lucide-react';

export default function AiInvestigationModal({ isOpen, onClose, investigation, incident }) {
  if (!isOpen || !investigation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto font-sans text-sm">
      <div className="w-full max-w-3xl my-8 rounded-md border border-[#262936] bg-[#161820] overflow-hidden flex flex-col max-h-[90vh] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#262936] bg-[#111218]">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-semibold text-[#e6e8f0]">Incident Postmortem</h3>
              <span className="text-[11px] px-1.5 py-0.5 rounded-sm bg-[#8b5cf6]/15 text-[#a78bfa] font-mono">
                {investigation.source || 'telemetry-engine'}
              </span>
            </div>
            <p className="text-xs text-[#9499ad] mt-1">
              Target: <span className="text-[#e6e8f0] font-mono">{incident?.endpoint || 'Global API'}</span> • Severity:{' '}
              <span className="uppercase text-[#fbbf24] font-mono">{incident?.severity || 'medium'}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-[#9499ad] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto text-[13.5px] text-[#d4d7e3]">
          <div className="p-4 rounded-md border border-[#262936] bg-[#0d0e12] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#a78bfa]">
              Executive Summary
            </div>
            <p className="text-[#e6e8f0] leading-relaxed">{investigation.summary}</p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold text-[#9499ad] uppercase tracking-wider">
              Verified Evidence
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-md border border-[#262936] bg-[#0d0e12]">
                <span className="text-[11px] text-[#666b80] block mb-1">What Happened</span>
                <p className="text-[#e6e8f0] leading-relaxed font-mono text-[13px]">{investigation.whatHappened}</p>
              </div>
              <div className="p-3.5 rounded-md border border-[#262936] bg-[#0d0e12]">
                <span className="text-[11px] text-[#666b80] block mb-1">Detection Window</span>
                <p className="text-[#e6e8f0] leading-relaxed font-mono text-[13px]">{investigation.whenHappened}</p>
              </div>
            </div>

            {investigation.metricChanges?.length > 0 && (
              <div className="rounded-md border border-[#262936] bg-[#0d0e12] overflow-x-auto">
                <table className="w-full text-left text-[13px] font-mono">
                  <thead>
                    <tr className="border-b border-[#262936] text-[#9499ad] bg-[#111218]">
                      <th className="px-3.5 py-2 font-sans font-medium">Metric</th>
                      <th className="px-3.5 py-2 font-sans font-medium">24h Baseline</th>
                      <th className="px-3.5 py-2 font-sans font-medium">Observed</th>
                      <th className="px-3.5 py-2 text-right font-sans font-medium">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262936]">
                    {investigation.metricChanges.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-3.5 py-2 text-[#e6e8f0] font-medium">{m.metric}</td>
                        <td className="px-3.5 py-2 text-[#d4d7e3] tabular-nums">{m.baseline}</td>
                        <td className="px-3.5 py-2 text-[#fbbf24] font-semibold tabular-nums">{m.observed}</td>
                        <td className="px-3.5 py-2 text-right text-[#f87171] font-semibold tabular-nums">
                          +{m.changePercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold text-[#9499ad] uppercase tracking-wider">
              Likely Causes (Hypotheses)
            </h4>
            <div className="space-y-2.5">
              {investigation.hypotheses?.map((h, idx) => (
                <div key={idx} className="p-3.5 rounded-md border border-[#262936] bg-[#0d0e12] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#e6e8f0]">{h.title}</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-sm uppercase font-mono ${
                        h.likelihood === 'high'
                          ? 'border border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171]'
                          : 'border border-[#fbbf24]/40 bg-[#fbbf24]/10 text-[#fbbf24]'
                      }`}
                    >
                      {h.likelihood}
                    </span>
                  </div>
                  <p className="text-[#9499ad] leading-relaxed text-[13px]">{h.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold text-[#9499ad] uppercase tracking-wider">
              Verification Commands
            </h4>
            <div className="p-3.5 rounded-md border border-[#262936] bg-[#0a0b0f] space-y-1.5 text-[13px]">
              {investigation.investigationSteps?.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2 font-mono text-[#d4d7e3]">
                  <span className="text-[#a78bfa] select-none">$</span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold text-[#9499ad] uppercase tracking-wider">
              Recommended Remediation
            </h4>
            <ul className="p-3.5 rounded-md border border-[#262936] bg-[#0d0e12] space-y-1.5 list-disc list-inside text-[#d4d7e3] text-[13px]">
              {investigation.remediation?.map((action, idx) => (
                <li key={idx} className="leading-relaxed">
                  {action}
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-md border border-[#262936] bg-[#0d0e12] text-xs text-[#666b80]">
            {investigation.uncertaintyDisclaimer ||
              'Hypotheses are grounded in telemetry statistics and require validation against application logs.'}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#262936] bg-[#111218] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-[#262936] hover:bg-[#343849] text-[#e6e8f0] text-[13px] font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
