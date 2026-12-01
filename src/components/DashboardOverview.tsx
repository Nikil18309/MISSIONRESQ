import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import type {
  AffectedAreaGeoJSON,
  AgentPipelineRun,
  AssessmentReport,
  DamageAssessment,
  Disaster,
  EmergencyResource,
  ObjectDetection,
  ResponseRecommendation,
} from '../types';

export type WorkspaceSection =
  | 'dashboard'
  | 'upload'
  | 'detection'
  | 'damage'
  | 'georef'
  | 'map'
  | 'agents'
  | 'planning'
  | 'analytics';

interface DashboardOverviewProps {
  disasters: Disaster[];
  affectedAreas: AffectedAreaGeoJSON[];
  detections: ObjectDetection[];
  assessments: DamageAssessment[];
  resources: EmergencyResource[];
  agentRuns: AgentPipelineRun[];
  recommendations: ResponseRecommendation[];
  reports: AssessmentReport[];
  onNavigate: (section: WorkspaceSection) => void;
}

const SEVERITY_COLORS: Record<string, string> = {
  'No visible damage': '#16A34A',
  'Low damage': '#3B82F6',
  'Moderate damage': '#D97706',
  'Severe damage': '#EA580C',
  'Critical damage': '#DC2626',
};

export function DashboardOverview({
  disasters,
  affectedAreas,
  detections,
  assessments,
  resources,
  agentRuns,
  recommendations,
  reports,
  onNavigate,
}: DashboardOverviewProps) {
  const peopleDetected = detections.filter((d) => d.objectClass === 'person').length;
  const buildingsDamaged =
    detections.filter((d) => d.objectClass === 'building' || d.objectClass === 'damaged_infrastructure').length +
    assessments.filter((a) => a.targetCategory === 'building' || a.targetCategory === 'flood_building').length;
  const vehiclesDetected = detections.filter((d) => d.objectClass === 'vehicle').length;
  const criticalLocations =
    affectedAreas.filter((a) => a.riskLevel === 'critical').length +
    recommendations.filter((r) => r.priority === 'Critical Priority').length;
  const availableResourcesCount = resources.reduce((sum, r) => sum + r.availableUnits, 0);
  const activeAgentTasks = agentRuns.filter((r) => r.status === 'running').length;

  const stats = [
    { label: 'Disasters Monitored', value: disasters.length, sub: 'Active regional events' },
    { label: 'Affected Areas', value: affectedAreas.length, sub: `${disasters.reduce((s, d) => s + d.affectedAreaKm2, 0).toFixed(1)} km2 total` },
    { label: 'People Detected', value: peopleDetected, sub: 'UAV & satellite vision' },
    { label: 'Buildings Damaged', value: buildingsDamaged, sub: 'Footprints & assessments' },
    { label: 'Vehicles Detected', value: vehiclesDetected, sub: 'Stranded & emergency' },
    { label: 'Critical Locations', value: criticalLocations, sub: 'Immediate priority zones' },
    { label: 'Available Resources', value: availableResourcesCount, sub: `${resources.length} resource pools` },
    { label: 'Active AI Tasks', value: activeAgentTasks, sub: `${agentRuns.length} total pipeline runs` },
  ];

  // Chart 1: Object Detections by Class
  const detectionClassCounts = [
    { name: 'People', count: detections.filter((d) => d.objectClass === 'person').length },
    { name: 'Vehicles', count: detections.filter((d) => d.objectClass === 'vehicle').length },
    { name: 'Buildings', count: detections.filter((d) => d.objectClass === 'building').length },
    { name: 'Roads', count: detections.filter((d) => d.objectClass === 'road').length },
    { name: 'Flooded', count: detections.filter((d) => d.objectClass === 'flooded_region').length },
    { name: 'Damaged Infra', count: detections.filter((d) => d.objectClass === 'damaged_infrastructure').length },
  ];

  // Chart 2: Damage Classification Distribution
  const damageTiers = [
    'No visible damage',
    'Low damage',
    'Moderate damage',
    'Severe damage',
    'Critical damage',
  ];
  const damageDistribution = damageTiers
    .map((tier) => ({
      name: tier,
      value: assessments.filter((a) => a.classification === tier).length,
    }))
    .filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Top 8 Operational Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
          >
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
              {item.value}
            </p>
            <p className="text-xs text-slate-500 mt-1">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Disaster Activity &amp; Object Detections
              </h2>
              <p className="text-xs text-slate-500">
                Detected entities across monitored satellite and UAV imagery
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('detection')}
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Inspect Detections
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={detectionClassCounts} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '6px',
                    borderColor: '#CBD5E1',
                  }}
                />
                <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Damage Severity Distribution
              </h2>
              <p className="text-xs text-slate-500">
                Standardized 5-tier assessment breakdown
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('damage')}
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Damage View
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={damageDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {damageDistribution.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={SEVERITY_COLORS[entry.name] || '#64748B'}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '6px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {damageDistribution.map((entry) => (
              <div key={entry.name} className="flex items-center justify-between text-xs text-slate-600">
                <span className="truncate">{entry.name}</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Alerts, Emergency Status, and Recent Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Priority Alerts &amp; Emergency Response Status
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('planning')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Review Plans
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recommendations.slice(0, 4).map((rec) => {
              const isCritical = rec.priority === 'Critical Priority';
              const isHigh = rec.priority === 'High Priority';
              return (
                <div key={rec.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isCritical
                            ? 'text-red-600'
                            : isHigh
                              ? 'text-orange-600'
                              : 'text-emerald-600'
                        }`}
                      />
                      <span
                        className={`font-semibold ${
                          isCritical
                            ? 'text-red-700'
                            : isHigh
                              ? 'text-orange-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {rec.priority}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500 truncate">{rec.nearbyHospital}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1 truncate">
                      {rec.targetArea}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{rec.explanation}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        rec.approvalStatus === 'approved'
                          ? 'text-emerald-700'
                          : rec.approvalStatus === 'rejected'
                            ? 'text-red-700'
                            : 'text-orange-700'
                      }`}
                    >
                      {rec.approvalStatus === 'approved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {rec.approvalStatus === 'approved'
                        ? 'Approved'
                        : rec.approvalStatus === 'rejected'
                          ? 'Rejected'
                          : 'Awaiting Approval'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Analysis Reports &amp; Active Disasters
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Export Center
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {reports.slice(0, 3).map((rep) => (
              <div key={rep.id} className="py-3 first:pt-0">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{rep.generatedBy}</span>
                  <span className="font-mono tabular-nums">{rep.createdAt.slice(0, 10)}</span>
                </div>
                <p className="text-sm font-medium text-slate-900 mt-1">{rep.title}</p>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{rep.aiSummary}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="px-3.5 py-2 bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              Open Interactive Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
            >
              Upload Satellite / UAV Data
            </button>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
            >
              Run 6-Agent Pipeline
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
