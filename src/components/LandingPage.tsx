import { ArrowRight, Compass, Layers, Radio, ShieldCheck, Satellite, Activity } from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
  onDemoLogin: () => void;
}

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Multi-Source Satellite & UAV Ingestion',
    description:
      'Ingest pre- and post-disaster satellite orthophotos, UAV oblique imagery, MP4/MOV aerial video feeds, camera intrinsics, and GeoJSON layers in a single validated pipeline.',
    span: 'lg:col-span-2',
  },
  {
    index: '02.',
    title: 'Computer Vision Object & Hazard Detection',
    description:
      'Detect people, stranded vehicles, damaged buildings, passable or flooded roads, and infrastructure failures with bounding boxes and exportable annotated imagery.',
    span: 'lg:col-span-1',
  },
  {
    index: '03.',
    title: 'Before/After Structural Damage Assessment',
    description:
      'Compare pre-event baselines against post-event captures across five standardized severity tiers, explicitly separating AI estimates from field-verified observations.',
    span: 'lg:col-span-1',
  },
  {
    index: '04.',
    title: 'Pinhole Georeferencing & Ground-Truth Audit',
    description:
      'Project pixel bounding boxes into WGS84 latitude/longitude using UAV GNSS, gimbal attitude, and focal geometry, benchmarked against ground-truth checkpoints.',
    span: 'lg:col-span-2',
  },
  {
    index: '05.',
    title: 'Six-Agent Orchestrated Reasoning',
    description:
      'Specialised Image, Damage, Geospatial, Risk Prioritisation, Emergency Planning, and Report Generation agents stream live step-by-step progress over WebSockets.',
    span: 'lg:col-span-2',
  },
  {
    index: '06.',
    title: 'Human-Approved Dispatch & GeoJSON/PDF Exports',
    description:
      'Pair critical-sector recommendations with hospital proximity and passable corridors, gated by commander approval and exportable as PDF, CSV, and GeoJSON.',
    span: 'lg:col-span-1',
  },
];

const WORKFLOW_STEPS = [
  { step: 'Step 1', label: 'Ingest Imagery & Telemetry', detail: 'Satellite, UAV photos/video, GNSS & GeoJSON' },
  { step: 'Step 2', label: 'Detect & Georeference', detail: 'Bounding boxes projected to WGS84 coordinates' },
  { step: 'Step 3', label: 'Assess & Prioritise', detail: 'Before/after comparison & life-safety triage' },
  { step: 'Step 4', label: 'Approve & Dispatch', detail: 'Human-verified plans, routing & PDF/GeoJSON' },
];

export function LandingPage({ onGetStarted, onDemoLogin }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#0A1628]/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            AegisGeo Command
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#architecture" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              API Docs
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Command
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative bg-[#0A1628] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_command_satellite_1796104788599.jpg"
            alt="Earth observation satellite and reconnaissance UAV scanning a flood-affected river delta"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A1628] via-[#0A1628]/85 to-[#0A1628]/35" />
        </div>

        <div className="relative max-w-[1320px] mx-auto px-6 py-24 lg:py-32">
          <div className="max-w-2xl space-y-6">
            <p className="text-sm font-medium text-blue-300 tracking-wide">
              Multi-Agent Geospatial Intelligence &amp; Emergency Coordination
            </p>
            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
            >
              AI-Powered Disaster Assessment &amp; Emergency Response
            </h1>
            <p className="text-base lg:text-lg text-slate-200 leading-relaxed max-w-xl">
              Transform satellite orthophotos, UAV imagery, and aerial video into georeferenced detections,
              before-and-after damage classifications, and human-approved dispatch plans within minutes.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#capabilities"
                className="inline-flex items-center gap-2 px-5 py-3 border border-slate-600 hover:border-slate-400 text-slate-100 font-medium text-sm rounded-md transition-colors whitespace-nowrap"
              >
                Explore Features
              </a>
              <button
                type="button"
                onClick={onDemoLogin}
                className="text-sm font-medium text-blue-300 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer px-2 py-2"
              >
                Open Live Demonstration Mode
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section id="capabilities" className="max-w-[1320px] mx-auto px-6 py-20 w-full">
        <div className="max-w-2xl mb-12">
          <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            Operational Capabilities Built for Command Teams
          </h2>
          <p className="mt-3 text-slate-600 text-base leading-relaxed">
            Every module connects directly to a shared geospatial backend so imagery, computer vision
            outputs, and field verification converge on one interactive map.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap) => (
            <div
              key={cap.index}
              className={`${cap.span} bg-white border border-slate-200 rounded-lg p-7 flex flex-col justify-between`}
            >
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700 mb-3">{cap.index}</p>
                <h3 className="font-display text-lg font-semibold text-slate-900 mb-2.5">
                  {cap.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{cap.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture & Technology Overview */}
      <section id="architecture" className="bg-[#0F1F38] text-white py-20 border-y border-slate-800">
        <div className="max-w-[1320px] mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
                Six Specialised AI Agents. One Auditable Chain.
              </h2>
              <p className="text-slate-300 text-sm lg:text-base leading-relaxed">
                Instead of opaque black-box alerts, AegisGeo Command separates perception, damage scoring,
                geospatial projection, risk triage, resource matching, and briefing synthesis into inspectable
                agent stages with live WebSocket telemetry.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Decision-support safeguard: AI estimates and recommended dispatches remain clearly labeled
                and require explicit human command approval before emergency deployment.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { icon: Satellite, name: 'Image Analysis Agent', desc: 'Multimodal vision bounding boxes & hazard extraction' },
                { icon: Layers, name: 'Damage Assessment Agent', desc: 'Pre/post change scoring across 5 severity tiers' },
                { icon: Compass, name: 'Geospatial Analysis Agent', desc: 'Pinhole WGS84 projection & road passability check' },
                { icon: Activity, name: 'Risk Prioritisation Agent', desc: 'Life-safety & isolation weighting by sector' },
                { icon: Radio, name: 'Response Planning Agent', desc: 'Resource-to-incident matching & accessible routing' },
                { icon: ShieldCheck, name: 'Report Generation Agent', desc: 'Executive synthesis for PDF, CSV & GeoJSON export' },
              ].map((agent) => {
                const Icon = agent.icon;
                return (
                  <div
                    key={agent.name}
                    className="bg-[#152847] border border-slate-700/70 rounded-lg p-5 space-y-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                      <h3 className="font-display text-sm font-semibold text-white">{agent.name}</h3>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{agent.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Strip */}
      <section id="workflow" className="max-w-[1320px] mx-auto px-6 py-20 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              End-to-End Operational Workflow
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              From raw aerial capture to verified field deployment in four structured phases.
            </p>
          </div>
          <button
            type="button"
            onClick={onDemoLogin}
            className="px-4 py-2.5 bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap self-start cursor-pointer"
          >
            Run Demonstration Workflow
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {WORKFLOW_STEPS.map((item) => (
            <div key={item.step} className="bg-white border border-slate-200 rounded-lg p-6">
              <p className="font-mono text-xs text-blue-700 font-semibold">{item.step}</p>
              <h3 className="font-display text-base font-semibold text-slate-900 mt-2">{item.label}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="max-w-[1320px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-medium text-slate-700">AegisGeo Command</span>
          <div className="flex items-center gap-6">
            <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-slate-900">
              REST API Documentation
            </a>
            <button type="button" onClick={onGetStarted} className="hover:text-slate-900 cursor-pointer">
              Operator Sign In
            </button>
            <span>Decision-Support Platform · Human Verification Required</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
