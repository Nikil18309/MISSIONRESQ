import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Compass,
  Layers,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  ScanSearch,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { apiFetch, setAuthToken } from './api';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { DashboardOverview, type WorkspaceSection } from './components/DashboardOverview';
import { DataUploadView } from './components/DataUploadView';
import { ObjectDetectionView } from './components/ObjectDetectionView';
import { DamageAssessmentView } from './components/DamageAssessmentView';
import { GeoreferencingView } from './components/GeoreferencingView';
import { InteractiveMapView } from './components/InteractiveMapView';
import { AgentOrchestrationView } from './components/AgentOrchestrationView';
import { EmergencyPlanningView } from './components/EmergencyPlanningView';
import { AnalyticsReportsView } from './components/AnalyticsReportsView';
import type {
  ActivityLog,
  AffectedAreaGeoJSON,
  AgentPipelineRun,
  AssessmentReport,
  DamageAssessment,
  Disaster,
  EmergencyResource,
  MapFacility,
  ObjectDetection,
  PublicUser,
  ResponseRecommendation,
  RoadSegment,
  UploadedFileRecord,
  VideoProcessingTask,
} from './types';

type AppScreen = 'landing' | 'auth' | 'workspace';

const NAV_ITEMS: Array<{ id: WorkspaceSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Command Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Interactive Disaster Map', icon: MapIcon },
  { id: 'upload', label: 'Satellite & UAV Upload', icon: UploadCloud },
  { id: 'detection', label: 'AI Object Detection', icon: ScanSearch },
  { id: 'damage', label: 'Damage Assessment', icon: Layers },
  { id: 'georef', label: 'Georeferencing & Accuracy', icon: Compass },
  { id: 'agents', label: 'Multi-Agent AI Pipeline', icon: Bot },
  { id: 'planning', label: 'Emergency Response Plan', icon: ShieldCheck },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
];

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [agentLaunchFileId, setAgentLaunchFileId] = useState<string | undefined>(undefined);

  // Domain state
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [disasters, setDisasters] = useState<Disaster[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileRecord[]>([]);
  const [detections, setDetections] = useState<ObjectDetection[]>([]);
  const [assessments, setAssessments] = useState<DamageAssessment[]>([]);
  const [affectedAreas, setAffectedAreas] = useState<AffectedAreaGeoJSON[]>([]);
  const [facilities, setFacilities] = useState<MapFacility[]>([]);
  const [roadSegments, setRoadSegments] = useState<RoadSegment[]>([]);
  const [resources, setResources] = useState<EmergencyResource[]>([]);
  const [recommendations, setRecommendations] = useState<ResponseRecommendation[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentPipelineRun[]>([]);
  const [videoTasks, setVideoTasks] = useState<VideoProcessingTask[]>([]);
  const [reports, setReports] = useState<AssessmentReport[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [mapRes, filesRes, dmgRes, runsRes, vidRes, repRes, logsRes] = await Promise.all([
        apiFetch<{
          disasters: Disaster[];
          detections: ObjectDetection[];
          affectedAreas: AffectedAreaGeoJSON[];
          facilities: MapFacility[];
          roadSegments: RoadSegment[];
          resources: EmergencyResource[];
          recommendations: ResponseRecommendation[];
        }>('/api/map-data'),
        apiFetch<{ files: UploadedFileRecord[] }>('/api/uploads'),
        apiFetch<{ assessments: DamageAssessment[] }>('/api/damage-assessments'),
        apiFetch<{ runs: AgentPipelineRun[] }>('/api/agents/runs'),
        apiFetch<{ tasks: VideoProcessingTask[] }>('/api/video-tasks'),
        apiFetch<{ reports: AssessmentReport[] }>('/api/reports'),
        apiFetch<{ logs: ActivityLog[] }>('/api/activity-logs'),
      ]);

      setDisasters(mapRes.disasters);
      setDetections(mapRes.detections);
      setAffectedAreas(mapRes.affectedAreas);
      setFacilities(mapRes.facilities);
      setRoadSegments(mapRes.roadSegments);
      setResources(mapRes.resources);
      setRecommendations(mapRes.recommendations);
      setUploadedFiles(filesRes.files);
      setAssessments(dmgRes.assessments);
      setAgentRuns(runsRes.runs);
      setVideoTasks(vidRes.tasks);
      setReports(repRes.reports);
      setActivityLogs(logsRes.logs);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load command telemetry.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Connect WebSocket for live agent status streaming when in workspace
  useEffect(() => {
    if (screen !== 'workspace') return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg?.type === 'agent_run_update' && msg.run) {
          const incoming = msg.run as AgentPipelineRun;
          setAgentRuns((prev) => {
            const exists = prev.some((r) => r.id === incoming.id);
            if (exists) {
              return prev.map((r) => (r.id === incoming.id ? incoming : r));
            }
            return [incoming, ...prev];
          });
        }
      } catch {
        // Ignore malformed socket frames
      }
    };

    return () => {
      ws.close();
      setWsConnected(false);
    };
  }, [screen]);

  async function handleQuickDemoLogin() {
    try {
      const res = await apiFetch<{ token: string; user: PublicUser; isDemo: boolean }>(
        '/api/auth/demo',
        {
          method: 'POST',
          body: JSON.stringify({ role: 'officer' }),
        }
      );
      setAuthToken(res.token);
      setUser(res.user);
      setIsDemo(true);
      setScreen('workspace');
      await loadWorkspaceData();
    } catch {
      setScreen('auth');
    }
  }

  async function handleAuthSuccess(loggedInUser: PublicUser, demoFlag: boolean) {
    setUser(loggedInUser);
    setIsDemo(demoFlag);
    setScreen('workspace');
    await loadWorkspaceData();
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setIsDemo(false);
    setScreen('landing');
  }

  if (screen === 'landing') {
    return (
      <LandingPage
        onGetStarted={() => setScreen('auth')}
        onDemoLogin={handleQuickDemoLogin}
      />
    );
  }

  if (screen === 'auth' || !user) {
    return (
      <AuthView
        onSuccess={handleAuthSuccess}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === section);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Command Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0A1628] text-slate-200 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center border-b border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-white">
            AegisGeo Command
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-[#132544] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs space-y-3">
          <div>
            <p className="font-semibold text-white truncate">{user.name}</p>
            <p className="text-slate-400 truncate">
              {user.role === 'officer'
                ? 'Disaster Mgmt Officer'
                : user.role === 'administrator'
                  ? 'Administrator'
                  : 'Emergency Response Team'}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="text-blue-300 hover:text-white"
            >
              API Docs
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-64 bg-[#0A1628] text-white flex flex-col h-full p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-display font-bold text-sm">AegisGeo Command</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md ${
                      section === item.id ? 'bg-blue-600 text-white' : 'text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-auto py-2 text-xs text-slate-300 text-left"
            >
              Sign Out ({user.email})
            </button>
          </div>
          <div
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Workspace Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-700 border border-slate-300 rounded-md"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold text-slate-900 truncate">
                {activeNav?.label}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {isDemo
                  ? 'Demonstration Mode · Sample simulated imagery & detections clearly labeled'
                  : `${user.organization} · Live Operational Workspace`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadWorkspaceData}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5" />
              {loadingData ? 'Syncing...' : 'Refresh Telemetry'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1400px] w-full mx-auto">
          {dataError && (
            <div className="mb-5 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
              {dataError}
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardOverview
              disasters={disasters}
              affectedAreas={affectedAreas}
              detections={detections}
              assessments={assessments}
              resources={resources}
              agentRuns={agentRuns}
              recommendations={recommendations}
              reports={reports}
              onNavigate={setSection}
            />
          )}

          {section === 'upload' && (
            <DataUploadView
              disasters={disasters}
              uploadedFiles={uploadedFiles}
              onRefresh={loadWorkspaceData}
              onStartAgentAnalysis={(file) => {
                setAgentLaunchFileId(file.id);
                setSection('agents');
              }}
            />
          )}

          {section === 'detection' && (
            <ObjectDetectionView
              uploadedFiles={uploadedFiles}
              detections={detections}
              videoTasks={videoTasks}
              userRole={user.role}
              onRefresh={loadWorkspaceData}
            />
          )}

          {section === 'damage' && (
            <DamageAssessmentView
              disasters={disasters}
              uploadedFiles={uploadedFiles}
              assessments={assessments}
              userRole={user.role}
              onRefresh={loadWorkspaceData}
            />
          )}

          {section === 'georef' && <GeoreferencingView detections={detections} />}

          {section === 'map' && (
            <InteractiveMapView
              disasters={disasters}
              detections={detections}
              affectedAreas={affectedAreas}
              facilities={facilities}
              roadSegments={roadSegments}
              resources={resources}
              recommendations={recommendations}
            />
          )}

          {section === 'agents' && (
            <AgentOrchestrationView
              disasters={disasters}
              uploadedFiles={uploadedFiles}
              agentRuns={agentRuns}
              wsConnected={wsConnected}
              initialFileId={agentLaunchFileId}
              onRefresh={loadWorkspaceData}
            />
          )}

          {section === 'planning' && (
            <EmergencyPlanningView
              resources={resources}
              recommendations={recommendations}
              userRole={user.role}
              onRefresh={loadWorkspaceData}
            />
          )}

          {section === 'analytics' && (
            <AnalyticsReportsView
              disasters={disasters}
              affectedAreas={affectedAreas}
              detections={detections}
              assessments={assessments}
              resources={resources}
              recommendations={recommendations}
              reports={reports}
              activityLogs={activityLogs}
              userRole={user.role}
              onRefresh={loadWorkspaceData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
