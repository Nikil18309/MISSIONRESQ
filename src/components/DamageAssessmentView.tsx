import { useState } from 'react';
import { CheckCircle2, Columns2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  DamageAssessment,
  Disaster,
  UploadedFileRecord,
  UserRole,
} from '../types';

interface DamageAssessmentViewProps {
  disasters: Disaster[];
  uploadedFiles: UploadedFileRecord[];
  assessments: DamageAssessment[];
  userRole: UserRole;
  onRefresh: () => Promise<void>;
}

const SEVERITY_TEXT_STYLES: Record<string, string> = {
  'No visible damage': 'text-emerald-700',
  'Low damage': 'text-blue-700',
  'Moderate damage': 'text-amber-700',
  'Severe damage': 'text-orange-700',
  'Critical damage': 'text-red-700',
};

export function DamageAssessmentView({
  disasters,
  uploadedFiles,
  assessments,
  userRole,
  onRefresh,
}: DamageAssessmentViewProps) {
  const imageFiles = uploadedFiles.filter(
    (f) => f.category !== 'uav_video' && f.category !== 'geospatial' && f.category !== 'metadata'
  );

  const [beforeFileId, setBeforeFileId] = useState(
    imageFiles.find((f) => f.id === 'file-sat-before-01')?.id || imageFiles[0]?.id || ''
  );
  const [afterFileId, setAfterFileId] = useState(
    imageFiles.find((f) => f.id === 'file-sat-after-01')?.id || imageFiles[1]?.id || imageFiles[0]?.id || ''
  );
  const [compareLayout, setCompareLayout] = useState<'slider' | 'side_by_side'>('slider');
  const [sliderPos, setSliderPos] = useState(50);
  const [analysisMode, setAnalysisMode] = useState<'live_ai' | 'demo_simulation'>('live_ai');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const beforeFile = imageFiles.find((f) => f.id === beforeFileId);
  const afterFile = imageFiles.find((f) => f.id === afterFileId);

  async function handleRunComparison() {
    if (!afterFile) return;
    setError(null);
    setRunning(true);
    try {
      await apiFetch('/api/analysis/damage', {
        method: 'POST',
        body: JSON.stringify({
          disasterId: afterFile.disasterId || disasters[0]?.id,
          beforeFileId: beforeFile?.id || null,
          afterFileId: afterFile.id,
          mode: analysisMode,
        }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Damage assessment failed.');
    } finally {
      setRunning(false);
    }
  }

  async function handleVerifyAssessment(id: string) {
    try {
      await apiFetch(`/api/damage-assessments/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ fieldNotes: 'Verified by command officer against imagery.' }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification update failed.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-700">
            Before-Disaster
            <select
              value={beforeFileId}
              onChange={(e) => setBeforeFileId(e.target.value)}
              className="ml-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white max-w-[220px]"
            >
              <option value="">None (Post-event only)</option>
              {imageFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.originalName}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-700">
            After-Disaster
            <select
              value={afterFileId}
              onChange={(e) => setAfterFileId(e.target.value)}
              className="ml-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white max-w-[220px]"
            >
              {imageFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.originalName}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
            <button
              type="button"
              onClick={() => setCompareLayout('slider')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                compareLayout === 'slider' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Comparison Slider
            </button>
            <button
              type="button"
              onClick={() => setCompareLayout('side_by_side')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                compareLayout === 'side_by_side' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Side by Side
            </button>
          </div>

          <select
            value={analysisMode}
            onChange={(e) => setAnalysisMode(e.target.value as 'live_ai' | 'demo_simulation')}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
          >
            <option value="live_ai">Live AI Comparison (Gemini)</option>
            <option value="demo_simulation">Simulated Demo Baseline</option>
          </select>

          <button
            type="button"
            disabled={running || !afterFile}
            onClick={handleRunComparison}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {running ? 'Assessing...' : 'Run Damage Assessment'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
          {error}
        </div>
      )}

      {/* Visual Comparison Viewport */}
      {afterFile && (
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          {compareLayout === 'slider' && beforeFile ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Before: {beforeFile.originalName}</span>
                <span className="font-mono">Wipe: {sliderPos}%</span>
                <span>After: {afterFile.originalName}</span>
              </div>
              <div className="relative w-full h-[420px] rounded-md overflow-hidden border border-slate-200 bg-slate-950 select-none">
                <img
                  src={afterFile.url}
                  alt="After disaster"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  <img
                    src={beforeFile.url}
                    alt="Before disaster"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${sliderPos}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                aria-label="Before and after comparison slider"
                className="w-full cursor-pointer"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Before-Disaster Reference: {beforeFile?.originalName || 'Not Selected'}
                </p>
                {beforeFile ? (
                  <img
                    src={beforeFile.url}
                    alt="Before disaster"
                    referrerPolicy="no-referrer"
                    className="w-full h-80 object-cover rounded border border-slate-200"
                  />
                ) : (
                  <div className="w-full h-80 flex items-center justify-center bg-slate-100 rounded text-xs text-slate-500">
                    No pre-disaster baseline selected
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  After-Disaster Imagery: {afterFile.originalName}
                </p>
                <img
                  src={afterFile.url}
                  alt="After disaster"
                  referrerPolicy="no-referrer"
                  className="w-full h-80 object-cover rounded border border-slate-200"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Damage Assessments Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Structural &amp; Surface Damage Classifications
            </h3>
            <p className="text-xs text-slate-500">
              AI estimates are explicitly distinguished from field-verified engineering observations.
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {assessments.length} records
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {assessments.map((a) => (
            <div key={a.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`font-semibold ${SEVERITY_TEXT_STYLES[a.classification] || 'text-slate-900'}`}>
                    {a.classification}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-800">
                    {a.targetCategory.replace('_', ' ')}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {a.damagePercent}% estimated damage · {a.affectedAreaKm2} km2 · Conf {(a.confidence * 100).toFixed(0)}%
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={
                      a.verificationStatus === 'field_verified'
                        ? 'font-semibold text-emerald-700'
                        : 'font-medium text-orange-700'
                    }
                  >
                    {a.verificationStatus === 'field_verified'
                      ? 'Field Observation Verified'
                      : 'AI Estimate (Pending Field Verification)'}
                  </span>
                  {a.isSimulated && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">Simulated Demo</span>
                    </>
                  )}
                </div>
                <p className="text-sm text-slate-800">{a.summary}</p>
                {a.fieldNotes && (
                  <p className="text-xs text-emerald-800">Field note: {a.fieldNotes}</p>
                )}
              </div>

              {(userRole === 'administrator' || userRole === 'officer') &&
                a.verificationStatus !== 'field_verified' && (
                  <button
                    type="button"
                    onClick={() => handleVerifyAssessment(a.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded-md shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    Mark Field Verified
                  </button>
                )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
