import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Database, Download, FileText, RotateCcw } from 'lucide-react';
import { apiFetch, downloadAuthenticatedFile, generatePdfReport } from '../api';
import type {
  ActivityLog,
  AffectedAreaGeoJSON,
  AssessmentReport,
  DamageAssessment,
  Disaster,
  EmergencyResource,
  ObjectDetection,
  ResponseRecommendation,
  UserRole,
} from '../types';

interface AnalyticsReportsViewProps {
  disasters: Disaster[];
  affectedAreas: AffectedAreaGeoJSON[];
  detections: ObjectDetection[];
  assessments: DamageAssessment[];
  resources: EmergencyResource[];
  recommendations: ResponseRecommendation[];
  reports: AssessmentReport[];
  activityLogs: ActivityLog[];
  userRole: UserRole;
  onRefresh: () => Promise<void>;
}

export function AnalyticsReportsView({
  disasters,
  affectedAreas,
  detections,
  assessments,
  resources,
  recommendations,
  reports,
  activityLogs,
  userRole,
  onRefresh,
}: AnalyticsReportsViewProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const resourceChartData = resources.map((r) => ({
    name: r.type.replace('_', ' '),
    available: r.availableUnits,
    deployed: Math.max(0, r.totalUnits - r.availableUnits),
  }));

  const areaPopulationData = affectedAreas.map((a) => ({
    name: a.name.slice(0, 18),
    population: a.populationEstimate,
    areaKm2: a.areaKm2,
  }));

  const responseProgressData = [
    {
      stage: 'Approved',
      count: recommendations.filter((r) => r.approvalStatus === 'approved').length,
    },
    {
      stage: 'Pending Review',
      count: recommendations.filter((r) => r.approvalStatus === 'pending_human_approval').length,
    },
    {
      stage: 'Rejected',
      count: recommendations.filter((r) => r.approvalStatus === 'rejected').length,
    },
  ];

  async function handleResetDemo() {
    setStatusMsg(null);
    await apiFetch('/api/system/demo-reset', { method: 'POST' });
    await onRefresh();
    setStatusMsg('Demonstration dataset reset to baseline.');
  }

  return (
    <div className="space-y-6">
      {/* Export Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Analytics, Geospatial Exports &amp; Command Reports
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Download PDF briefings, RFC-7946 GeoJSON layers, CSV coordinate tables, and system
            audit snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              generatePdfReport({
                report: reports[0],
                disaster: disasters[0],
                detections,
                assessments,
                recommendations,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Download PDF Report
          </button>
          <button
            type="button"
            onClick={() => downloadAuthenticatedFile('/api/export/geojson', 'aegisgeo_detections.geojson')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export GeoJSON
          </button>
          <button
            type="button"
            onClick={() => downloadAuthenticatedFile('/api/export/csv', 'aegisgeo_detections.csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {userRole === 'administrator' && (
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/api/system/backup', 'aegisgeo_backup.json')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              DB Backup
            </button>
          )}
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          {statusMsg}
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
            Resource Availability vs Deployed
          </h3>
          <p className="text-xs text-slate-500 mb-3">Units across emergency depots</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resourceChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#475569' }} />
                <Tooltip contentStyle={{ fontSize: '12px' }} />
                <Bar dataKey="available" stackId="a" fill="#16A34A" />
                <Bar dataKey="deployed" stackId="a" fill="#1D4ED8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
            Affected Population by Zone
          </h3>
          <p className="text-xs text-slate-500 mb-3">Estimated residents in hazard polygons</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areaPopulationData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 10, fill: '#475569' }} />
                <Tooltip contentStyle={{ fontSize: '12px' }} />
                <Bar dataKey="population" fill="#EA580C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
            Response Plan Approval Progress
          </h3>
          <p className="text-xs text-slate-500 mb-3">Human-in-the-loop dispatch status</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={responseProgressData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#475569' }} />
                <Tooltip contentStyle={{ fontSize: '12px' }} />
                <Bar dataKey="count" fill="#0F1F38" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Reports & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Generated Assessment Reports ({reports.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div key={rep.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500">
                    {rep.generatedBy} · {rep.createdAt.slice(0, 10)}
                    {rep.isSimulated ? ' · Simulated Demo' : ''}
                  </p>
                  <h4 className="text-sm font-semibold text-slate-900">{rep.title}</h4>
                  <p className="text-xs text-slate-600">{rep.aiSummary}</p>
                  <p className="text-xs font-mono text-slate-500">{rep.damageSummary}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    generatePdfReport({
                      report: rep,
                      disaster: disasters.find((d) => d.id === rep.disasterId),
                      detections: detections.filter((d) => d.disasterId === rep.disasterId),
                      assessments: assessments.filter((a) => a.disasterId === rep.disasterId),
                      recommendations: recommendations.filter((r) => r.disasterId === rep.disasterId),
                    })
                  }
                  className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-xs font-semibold rounded shrink-0 cursor-pointer"
                >
                  PDF
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            System Security &amp; Activity Audit Log
          </h3>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
            {activityLogs.slice(0, 25).map((log) => (
              <div key={log.id} className="py-2 flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono font-semibold text-slate-800">{log.action}</p>
                  <p className="text-slate-600">
                    {log.actorEmail} ({log.actorRole}) · {log.target}
                  </p>
                </div>
                <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                  {log.timestamp.slice(11, 19)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
