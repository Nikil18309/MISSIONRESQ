import { useState } from 'react';
import { Bot, CheckCircle2, Clock, Loader2, Play, XCircle } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  AgentPipelineRun,
  AgentStatus,
  Disaster,
  UploadedFileRecord,
} from '../types';

interface AgentOrchestrationViewProps {
  disasters: Disaster[];
  uploadedFiles: UploadedFileRecord[];
  agentRuns: AgentPipelineRun[];
  wsConnected: boolean;
  initialFileId?: string;
  onRefresh: () => Promise<void>;
}

const STATUS_DISPLAY: Record<AgentStatus, { color: string; label: string }> = {
  Waiting: { color: 'text-slate-500', label: 'Waiting' },
  Processing: { color: 'text-blue-700', label: 'Processing' },
  Completed: { color: 'text-emerald-700', label: 'Completed' },
  Failed: { color: 'text-red-700', label: 'Failed' },
};

export function AgentOrchestrationView({
  disasters,
  uploadedFiles,
  agentRuns,
  wsConnected,
  initialFileId,
  onRefresh,
}: AgentOrchestrationViewProps) {
  const imageFiles = uploadedFiles.filter(
    (f) => f.category !== 'uav_video' && f.category !== 'geospatial' && f.category !== 'metadata'
  );

  const [selectedDisasterId, setSelectedDisasterId] = useState(disasters[0]?.id || '');
  const [selectedFileId, setSelectedFileId] = useState(
    initialFileId || imageFiles.find((f) => f.id === 'file-uav-flood-01')?.id || imageFiles[0]?.id || ''
  );
  const [beforeFileId, setBeforeFileId] = useState(
    imageFiles.find((f) => f.id === 'file-sat-before-01')?.id || ''
  );
  const [mode, setMode] = useState<'live_ai' | 'demo_simulation'>('live_ai');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string>(agentRuns[0]?.id || '');

  const displayedRun =
    agentRuns.find((r) => r.id === activeRunId) || agentRuns[0] || null;

  async function handleStartPipeline() {
    if (!selectedFileId || !selectedDisasterId) return;
    setError(null);
    setRunning(true);
    try {
      const res = await apiFetch<{ run: AgentPipelineRun }>('/api/agents/orchestrate', {
        method: 'POST',
        body: JSON.stringify({
          disasterId: selectedDisasterId,
          fileId: selectedFileId,
          beforeFileId: beforeFileId || null,
          mode,
        }),
      });
      setActiveRunId(res.run.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Multi-agent pipeline halted.');
      await onRefresh();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Orchestrator Control Panel */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Multi-Agent AI Orchestration Pipeline
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Coordinates 6 specialised agents sequentially across vision detection, damage scoring,
              georeferencing, risk triage, response planning, and reporting.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
            />
            <span>{wsConnected ? 'WebSocket Telemetry Connected' : 'WebSocket Reconnecting'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <label className="text-xs font-medium text-slate-700">
            Disaster Event
            <select
              value={selectedDisasterId}
              onChange={(e) => setSelectedDisasterId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              {disasters.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-700">
            Target Post-Event Imagery
            <select
              value={selectedFileId}
              onChange={(e) => setSelectedFileId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              {imageFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.originalName}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-700">
            Before-Disaster Baseline (Optional)
            <select
              value={beforeFileId}
              onChange={(e) => setBeforeFileId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="">None (Single-pass analysis)</option>
              {imageFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.originalName}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-700">
            Execution Mode
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'live_ai' | 'demo_simulation')}
              className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="live_ai">Live AI Pipeline (Gemini 4 Hydrogen)</option>
              <option value="demo_simulation">Demonstration Simulation</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-500">
            All agent recommendations require human command authorization prior to deployment.
          </p>
          <button
            type="button"
            disabled={running}
            onClick={handleStartPipeline}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? 'Orchestrating Agents...' : 'Execute 6-Agent Pipeline'}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Run History Selector + Active 6-Agent Stage Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Orchestration Runs ({agentRuns.length})
          </h3>
          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {agentRuns.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => setActiveRunId(run.id)}
                className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  displayedRun?.id === run.id
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-900">{run.id}</span>
                  <span
                    className={`font-semibold ${
                      run.status === 'completed'
                        ? 'text-emerald-700'
                        : run.status === 'failed'
                          ? 'text-red-700'
                          : 'text-blue-700'
                    }`}
                  >
                    {run.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {run.mode === 'live_ai' ? 'Live AI (Gemini)' : 'Simulated Demo'} ·{' '}
                  {run.startedAt.slice(11, 19)} UTC
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6">
          {!displayedRun ? (
            <p className="text-xs text-slate-500">Select or start an orchestration run to inspect agent steps.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    Execution Trace · {displayedRun.id}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Triggered by {displayedRun.triggeredBy} ·{' '}
                    {displayedRun.mode === 'live_ai' ? 'Live AI Execution' : 'Simulated Baseline'}
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  {displayedRun.steps.filter((s) => s.status === 'Completed').length} / 6 Agents Completed
                </span>
              </div>

              <div className="space-y-3">
                {displayedRun.steps.map((step) => {
                  const statusMeta = STATUS_DISPLAY[step.status];
                  return (
                    <div
                      key={step.id}
                      className="border border-slate-200 rounded-md p-4 bg-slate-50/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Bot className="w-4 h-4 text-slate-700" />
                          <span className="font-display text-sm font-semibold text-slate-900">
                            {step.stepOrder}. {step.agentName}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          {step.durationMs > 0 && (
                            <span className="font-mono text-slate-500 tabular-nums">
                              {(step.durationMs / 1000).toFixed(2)}s
                            </span>
                          )}
                          <span className={`inline-flex items-center gap-1 font-semibold ${statusMeta.color}`}>
                            {step.status === 'Completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {step.status === 'Processing' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            {step.status === 'Waiting' && <Clock className="w-3.5 h-3.5" />}
                            {step.status === 'Failed' && <XCircle className="w-3.5 h-3.5" />}
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 mt-2 leading-relaxed">{step.reasoning}</p>
                      {step.outputSummary && (
                        <p className="text-xs font-medium text-slate-900 mt-1.5">
                          Output: {step.outputSummary}
                        </p>
                      )}
                      {step.errorMessage && (
                        <p className="text-xs text-red-700 mt-1.5">Error: {step.errorMessage}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
