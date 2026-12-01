import { useState } from 'react';
import { CheckCircle2, ShieldAlert, Truck, XCircle, MapPin } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  EmergencyResource,
  PriorityLevel,
  ResponseRecommendation,
  UserRole,
} from '../types';

interface EmergencyPlanningViewProps {
  resources: EmergencyResource[];
  recommendations: ResponseRecommendation[];
  userRole: UserRole;
  onRefresh: () => Promise<void>;
}

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  'Critical Priority': 'text-red-700',
  'High Priority': 'text-orange-700',
  'Normal Priority': 'text-emerald-700',
};

export function EmergencyPlanningView({
  resources,
  recommendations,
  userRole,
  onRefresh,
}: EmergencyPlanningViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<'all' | PriorityLevel>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canApprove = userRole === 'administrator' || userRole === 'officer';

  async function handleDecision(id: string, decision: 'approved' | 'rejected') {
    setError(null);
    setBusyId(id);
    try {
      await apiFetch(`/api/recommendations/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record approval decision.');
    } finally {
      setBusyId(null);
    }
  }

  const filteredRecommendations = recommendations.filter(
    (r) => priorityFilter === 'all' || r.priority === priorityFilter
  );

  return (
    <div className="space-y-6">
      {/* Decision-Support Governance Notice */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 text-xs text-slate-700">
          <ShieldAlert className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-900">
              Decision Support Notice — Human Command Approval Required
            </p>
            <p className="text-slate-600 mt-0.5">
              AI-generated resource allocations and routing recommendations are advisory only.
              Authorized officers or administrators must verify road clearance and approve before
              unit dispatch.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
          {(['all', 'Critical Priority', 'High Priority', 'Normal Priority'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                priorityFilter === p ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {p === 'all' ? 'All Priorities' : p}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
          {error}
        </div>
      )}

      {/* Priority Recommendations */}
      <div className="space-y-4">
        {filteredRecommendations.map((rec) => (
          <div
            key={rec.id}
            className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-6"
          >
            <div className="space-y-3 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`font-semibold ${PRIORITY_STYLES[rec.priority]}`}>
                  {rec.priority}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {rec.lat.toFixed(4)}, {rec.lng.toFixed(4)}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-slate-600">
                  {rec.isSimulated ? 'Simulated Demo Recommendation' : 'Live AI Recommendation'}
                </span>
              </div>

              <h3 className="font-display text-base font-semibold text-slate-900">
                {rec.targetArea}
              </h3>

              <p className="text-sm text-slate-700 leading-relaxed">{rec.explanation}</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <p className="text-slate-500">Recommended Resources</p>
                  <ul className="mt-1 space-y-0.5 font-medium text-slate-900">
                    {rec.recommendedResources.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-slate-500">Nearest Medical Facility</p>
                  <p className="mt-1 font-medium text-slate-900">{rec.nearbyHospital}</p>
                </div>
                <div>
                  <p className="text-slate-500">Accessible Dispatch Route</p>
                  <p className="mt-1 font-medium text-slate-900">{rec.accessibleRoute}</p>
                </div>
              </div>
            </div>

            <div className="lg:w-60 shrink-0 flex flex-col justify-between gap-3 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-5">
              <div>
                <p className="text-xs text-slate-500">Command Status</p>
                <p
                  className={`text-sm font-semibold mt-0.5 ${
                    rec.approvalStatus === 'approved'
                      ? 'text-emerald-700'
                      : rec.approvalStatus === 'rejected'
                        ? 'text-red-700'
                        : 'text-orange-700'
                  }`}
                >
                  {rec.approvalStatus === 'approved'
                    ? 'Approved for Dispatch'
                    : rec.approvalStatus === 'rejected'
                      ? 'Rejected'
                      : 'Pending Human Approval'}
                </p>
                {rec.approvedBy && (
                  <p className="text-xs text-slate-500 mt-1">By {rec.approvedBy}</p>
                )}
              </div>

              {canApprove ? (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={busyId === rec.id || rec.approvalStatus === 'approved'}
                    onClick={() => handleDecision(rec.id, 'approved')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-45 text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Deployment
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rec.id || rec.approvalStatus === 'rejected'}
                    onClick={() => handleDecision(rec.id, 'rejected')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-300 hover:bg-slate-50 disabled:opacity-45 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject / Hold
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Switch to Officer or Administrator role to authorize dispatch.
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Available Emergency Resource Inventory */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-slate-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Available Emergency Resources &amp; Staging Depots
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {resources.length} asset categories
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Resource</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold">Staging Location</th>
                <th className="py-2.5 px-4 font-semibold text-right">Available</th>
                <th className="py-2.5 px-4 font-semibold text-right">Total Pool</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resources.map((res) => (
                <tr key={res.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{res.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{res.type.replace('_', ' ')}</td>
                  <td className="py-2.5 px-4 text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {res.baseLocation}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {res.availableUnits}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                    {res.totalUnits}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`font-semibold ${
                        res.availableUnits > 0 ? 'text-emerald-700' : 'text-orange-700'
                      }`}
                    >
                      {res.availableUnits > 0 ? 'Ready' : 'Fully Deployed'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
