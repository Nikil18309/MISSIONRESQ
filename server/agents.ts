import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type, GenerateContentResponse } from '@google/genai';
import { db } from './db';
import { projectPixelToWgs84, haversineMeters } from './georef';
import type {
  AgentExecutionLog,
  AgentName,
  AgentPipelineRun,
  AssessmentReport,
  DamageAssessment,
  DamageClassification,
  DetectionClass,
  ObjectDetection,
  PriorityLevel,
  ResponseRecommendation,
  UploadedFileRecord,
} from '../src/types';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to run live AI analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ALLOWED_ASSET_ROOTS = [
  path.resolve(process.cwd(), 'uploads'),
  path.resolve(process.cwd(), 'src', 'assets', 'images'),
];

function resolveSafeImageBytes(fileUrl: string): { base64: string; mimeType: string } | null {
  try {
    const cleaned = fileUrl.replace(/^\/+/, '');
    const resolved = path.resolve(process.cwd(), cleaned);
    const isAllowed = ALLOWED_ASSET_ROOTS.some((root) =>
      resolved.startsWith(root + path.sep)
    );
    if (!isAllowed || !fs.existsSync(resolved)) {
      return null;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mimeType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    const buf = fs.readFileSync(resolved);
    return { base64: buf.toString('base64'), mimeType };
  } catch {
    return null;
  }
}

export async function runLiveObjectDetection(
  file: UploadedFileRecord,
  timestampSec: number | null = null,
  overrideImageBase64?: string,
  overrideMimeType?: string
): Promise<ObjectDetection[]> {
  const ai = getGeminiClient();

  let imageData: { base64: string; mimeType: string } | null = null;
  if (overrideImageBase64 && overrideMimeType) {
    imageData = { base64: overrideImageBase64, mimeType: overrideMimeType };
  } else {
    imageData = resolveSafeImageBytes(file.url);
  }

  if (!imageData) {
    throw new Error(
      `Image bytes unavailable for "${file.originalName}". Live Vision detection requires an uploaded JPG/PNG image or frame capture.`
    );
  }

  const prompt = `You are a computer vision disaster reconnaissance model analyzing satellite or UAV imagery.
Detect up to 8 key disaster-relevant objects in this image across these classes ONLY:
- person
- vehicle
- building
- road
- flooded_region
- damaged_infrastructure

Return normalized bounding boxes [ymin, xmin, ymax, xmax] scaled 0 to 1000, realistic confidence (0.50 to 0.99), and a concise descriptive label.`;

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: imageData.mimeType,
            data: imageData.base64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          detections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                objectClass: {
                  type: Type.STRING,
                  description:
                    'One of: person, vehicle, building, road, flooded_region, damaged_infrastructure',
                },
                label: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                ymin: { type: Type.INTEGER },
                xmin: { type: Type.INTEGER },
                ymax: { type: Type.INTEGER },
                xmax: { type: Type.INTEGER },
              },
              required: ['objectClass', 'label', 'confidence', 'ymin', 'xmin', 'ymax', 'xmax'],
            },
          },
        },
        required: ['detections'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{"detections":[]}').trim()) as {
    detections: Array<{
      objectClass: string;
      label: string;
      confidence: number;
      ymin: number;
      xmin: number;
      ymax: number;
      xmax: number;
    }>;
  };

  const validClasses: DetectionClass[] = [
    'person',
    'vehicle',
    'building',
    'road',
    'flooded_region',
    'damaged_infrastructure',
  ];

  const createdAt = new Date().toISOString();

  return (parsed.detections || []).map((det, idx) => {
    const cls: DetectionClass = validClasses.includes(det.objectClass as DetectionClass)
      ? (det.objectClass as DetectionClass)
      : 'damaged_infrastructure';

    const ymin = Math.max(0, Math.min(990, Number(det.ymin) || 0));
    const xmin = Math.max(0, Math.min(990, Number(det.xmin) || 0));
    const ymax = Math.max(ymin + 10, Math.min(1000, Number(det.ymax) || ymin + 50));
    const xmax = Math.max(xmin + 10, Math.min(1000, Number(det.xmax) || xmin + 50));

    const cx = (xmin + xmax) / 2;
    const cy = (ymin + ymax) / 2;

    const geo = projectPixelToWgs84({
      uavLat: file.lat,
      uavLng: file.lng,
      intrinsics: file.cameraIntrinsics,
      normX: cx,
      normY: cy,
    });

    return {
      id: `det-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      disasterId: file.disasterId,
      fileId: file.id,
      objectClass: cls,
      label: det.label || cls,
      confidence: Number(Math.max(0.5, Math.min(0.99, Number(det.confidence) || 0.85)).toFixed(2)),
      bbox: [ymin, xmin, ymax, xmax],
      timestampSec,
      lat: geo.lat,
      lng: geo.lng,
      positionalAccuracyM: geo.estimatedUncertaintyM,
      verificationStatus: 'ai_estimate',
      isSimulated: false,
      createdAt,
    };
  });
}

export async function runLiveDamageAssessment(
  disasterId: string,
  afterFile: UploadedFileRecord,
  beforeFile: UploadedFileRecord | null
): Promise<DamageAssessment[]> {
  const ai = getGeminiClient();

  const afterBytes = resolveSafeImageBytes(afterFile.url);
  if (!afterBytes) {
    throw new Error(`After-disaster image bytes unavailable for "${afterFile.originalName}".`);
  }

  const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
  if (beforeFile) {
    const beforeBytes = resolveSafeImageBytes(beforeFile.url);
    if (beforeBytes) {
      parts.push({ text: 'BEFORE-DISASTER REFERENCE IMAGE:' });
      parts.push({ inlineData: { mimeType: beforeBytes.mimeType, data: beforeBytes.base64 } });
    }
  }
  parts.push({ text: 'AFTER-DISASTER IMAGE TO ASSESS:' });
  parts.push({ inlineData: { mimeType: afterBytes.mimeType, data: afterBytes.base64 } });

  parts.push({
    text: `You are a Disaster Damage Assessment Agent. Compare the before-disaster and after-disaster imagery (or evaluate the post-disaster imagery if no before reference is provided).
Produce 2 to 4 structured damage assessments covering applicable categories from:
building, road, flood_building, flood_road, infrastructure, land_surface.
Classify each strictly into one of:
"No visible damage", "Low damage", "Moderate damage", "Severe damage", "Critical damage".
Note that all outputs are AI estimates requiring field verification.`,
  });

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assessments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                targetCategory: { type: Type.STRING },
                classification: { type: Type.STRING },
                affectedAreaKm2: { type: Type.NUMBER },
                damagePercent: { type: Type.NUMBER },
                confidence: { type: Type.NUMBER },
                summary: { type: Type.STRING },
              },
              required: [
                'targetCategory',
                'classification',
                'affectedAreaKm2',
                'damagePercent',
                'confidence',
                'summary',
              ],
            },
          },
        },
        required: ['assessments'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{"assessments":[]}').trim()) as {
    assessments: Array<{
      targetCategory: string;
      classification: string;
      affectedAreaKm2: number;
      damagePercent: number;
      confidence: number;
      summary: string;
    }>;
  };

  const validClasses: DamageClassification[] = [
    'No visible damage',
    'Low damage',
    'Moderate damage',
    'Severe damage',
    'Critical damage',
  ];

  const validCats: DamageAssessment['targetCategory'][] = [
    'building',
    'road',
    'flood_building',
    'flood_road',
    'infrastructure',
    'land_surface',
  ];

  const createdAt = new Date().toISOString();
  return (parsed.assessments || []).map((a, idx) => ({
    id: `dmg-ai-${Date.now()}-${idx}`,
    disasterId,
    beforeFileId: beforeFile?.id ?? null,
    afterFileId: afterFile.id,
    targetCategory: validCats.includes(a.targetCategory as DamageAssessment['targetCategory'])
      ? (a.targetCategory as DamageAssessment['targetCategory'])
      : 'infrastructure',
    classification: validClasses.includes(a.classification as DamageClassification)
      ? (a.classification as DamageClassification)
      : 'Moderate damage',
    affectedAreaKm2: Number(Math.max(0.05, Number(a.affectedAreaKm2) || 0.5).toFixed(2)),
    damagePercent: Number(Math.max(0, Math.min(100, Number(a.damagePercent) || 25)).toFixed(0)),
    confidence: Number(Math.max(0.5, Math.min(0.99, Number(a.confidence) || 0.85)).toFixed(2)),
    summary: a.summary || 'AI damage estimate generated from imagery.',
    verificationStatus: 'ai_estimate',
    isSimulated: false,
    createdAt,
  }));
}

export type PipelineBroadcastFn = (event: {
  type: 'agent_run_update';
  run: AgentPipelineRun;
}) => void;

const AGENT_SEQUENCE: AgentName[] = [
  'Image Analysis Agent',
  'Damage Assessment Agent',
  'Geospatial Analysis Agent',
  'Risk Prioritisation Agent',
  'Emergency Response Planning Agent',
  'Report Generation Agent',
];

export async function runMultiAgentPipeline(params: {
  disasterId: string;
  fileId: string;
  beforeFileId?: string | null;
  triggeredBy: string;
  mode: 'live_ai' | 'demo_simulation';
  broadcast: PipelineBroadcastFn;
}): Promise<AgentPipelineRun> {
  const { disasterId, fileId, beforeFileId, triggeredBy, mode, broadcast } = params;
  const disaster = db.data.disasters.find((d) => d.id === disasterId);
  const file = db.data.uploadedFiles.find((f) => f.id === fileId);
  if (!disaster || !file) {
    throw new Error('Selected disaster or imagery file was not found.');
  }

  const runId = `run-${Date.now()}`;
  const startedAt = new Date().toISOString();

  const steps: AgentExecutionLog[] = AGENT_SEQUENCE.map((agentName, idx) => ({
    id: `${runId}-step-${idx + 1}`,
    runId,
    disasterId,
    agentName,
    stepOrder: idx + 1,
    status: 'Waiting',
    reasoning: 'Queued for upstream agent telemetry.',
    outputSummary: '',
    durationMs: 0,
    startedAt,
  }));

  const run: AgentPipelineRun = {
    id: runId,
    disasterId,
    fileId,
    triggeredBy,
    mode,
    status: 'running',
    startedAt,
    steps,
  };

  db.data.agentRuns.unshift(run);
  db.save();
  broadcast({ type: 'agent_run_update', run });

  const updateStep = (
    idx: number,
    patch: Partial<AgentExecutionLog>
  ) => {
    steps[idx] = { ...steps[idx], ...patch };
    db.save();
    broadcast({ type: 'agent_run_update', run });
  };

  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

  try {
    // STEP 1: Image Analysis Agent
    const t0 = Date.now();
    updateStep(0, {
      status: 'Processing',
      reasoning:
        mode === 'live_ai'
          ? `Running Gemini Vision object detection on ${file.originalName}...`
          : `Replaying simulated UAV/satellite computer-vision pipeline on ${file.originalName}...`,
      startedAt: new Date().toISOString(),
    });

    let detections: ObjectDetection[] = [];
    if (mode === 'live_ai') {
      detections = await runLiveObjectDetection(file);
      db.data.objectDetections.unshift(...detections);
    } else {
      await pause(650);
      detections = db.data.objectDetections.filter((d) => d.fileId === file.id);
      if (detections.length === 0) {
        // Generate georeferenced simulated demo detections for newly uploaded demo test
        const geo1 = projectPixelToWgs84({
          uavLat: file.lat,
          uavLng: file.lng,
          intrinsics: file.cameraIntrinsics,
          normX: 480,
          normY: 520,
        });
        detections = [
          {
            id: `det-sim-${Date.now()}`,
            disasterId,
            fileId: file.id,
            objectClass: 'damaged_infrastructure',
            label: 'Simulated Demo Target — Affected Infrastructure',
            confidence: 0.89,
            bbox: [350, 320, 680, 650],
            timestampSec: null,
            lat: geo1.lat,
            lng: geo1.lng,
            positionalAccuracyM: geo1.estimatedUncertaintyM,
            verificationStatus: 'ai_estimate',
            isSimulated: true,
            createdAt: new Date().toISOString(),
          },
        ];
        db.data.objectDetections.unshift(...detections);
      }
    }

    updateStep(0, {
      status: 'Completed',
      reasoning: `Analyzed ${file.originalName} (${file.cameraIntrinsics.imageWidthPx}x${file.cameraIntrinsics.imageHeightPx}) for people, vehicles, buildings, roads, and hazard footprints.`,
      outputSummary: `${detections.length} objects detected (${mode === 'live_ai' ? 'Live Gemini Vision' : 'Simulated Demo'}).`,
      durationMs: Date.now() - t0,
      completedAt: new Date().toISOString(),
    });

    // STEP 2: Damage Assessment Agent
    const t1 = Date.now();
    const beforeFile = beforeFileId
      ? db.data.uploadedFiles.find((f) => f.id === beforeFileId) ?? null
      : db.data.uploadedFiles.find(
          (f) => f.disasterId === disasterId && f.category === 'before_image'
        ) ?? null;

    updateStep(1, {
      status: 'Processing',
      reasoning: beforeFile
        ? `Comparing pre-disaster reference (${beforeFile.originalName}) with post-disaster imagery (${file.originalName})...`
        : `Evaluating structural and surface damage indicators in ${file.originalName}...`,
      startedAt: new Date().toISOString(),
    });

    let assessments: DamageAssessment[] = [];
    if (mode === 'live_ai') {
      assessments = await runLiveDamageAssessment(disasterId, file, beforeFile);
      db.data.damageAssessments.unshift(...assessments);
    } else {
      await pause(600);
      assessments = db.data.damageAssessments.filter((a) => a.disasterId === disasterId);
    }

    updateStep(1, {
      status: 'Completed',
      reasoning: beforeFile
        ? 'Completed pre/post comparison across buildings, road corridors, and surface inundation.'
        : 'Completed single-pass post-event structural damage classification (all values flagged AI Estimate).',
      outputSummary: `${assessments.length} damage assessments recorded. Highest severity: ${assessments[0]?.classification ?? 'Moderate damage'}.`,
      durationMs: Date.now() - t1,
      completedAt: new Date().toISOString(),
    });

    // STEP 3: Geospatial Analysis Agent
    const t2 = Date.now();
    updateStep(2, {
      status: 'Processing',
      reasoning: 'Projecting pixel detections to WGS84 coordinates and querying nearby hospitals, shelters, and passable roads...',
      startedAt: new Date().toISOString(),
    });

    await pause(450);
    const nearestHospital = db.data.facilities
      .filter((f) => f.category === 'hospital')
      .map((h) => ({
        hospital: h,
        distKm: haversineMeters(file.lat, file.lng, h.lat, h.lng) / 1000,
      }))
      .sort((a, b) => a.distKm - b.distKm)[0];

    const accessibleRoads = db.data.roadSegments.filter(
      (r) => r.disasterId === disasterId && r.status === 'accessible'
    );
    const blockedRoads = db.data.roadSegments.filter(
      (r) => r.disasterId === disasterId && r.status === 'blocked'
    );

    updateStep(2, {
      status: 'Completed',
      reasoning: `Projected ${detections.length} detections via UAV GNSS (${file.lat.toFixed(4)}, ${file.lng.toFixed(4)} @ ${file.cameraIntrinsics.altitudeM}m).`,
      outputSummary: `Nearest hospital: ${nearestHospital?.hospital.name ?? 'Regional Trauma Centre'} (${nearestHospital?.distKm.toFixed(1) ?? '1.5'} km). Accessible corridors: ${accessibleRoads.length}, Blocked: ${blockedRoads.length}.`,
      durationMs: Date.now() - t2,
      completedAt: new Date().toISOString(),
    });

    // STEP 4: Risk Prioritisation Agent
    const t3 = Date.now();
    updateStep(3, {
      status: 'Processing',
      reasoning: 'Evaluating life-safety indicators, trapped population density, damage severity, and road isolation...',
      startedAt: new Date().toISOString(),
    });

    const peopleCount = detections.filter((d) => d.objectClass === 'person').length;
    const criticalDamageCount = assessments.filter(
      (a) => a.classification === 'Critical damage' || a.classification === 'Severe damage'
    ).length;

    let priorityLevel: PriorityLevel = 'Normal Priority';
    if (peopleCount > 0 || criticalDamageCount > 0 || disaster.severity === 'critical') {
      priorityLevel = 'Critical Priority';
    } else if (detections.length >= 3 || disaster.severity === 'severe') {
      priorityLevel = 'High Priority';
    }

    let priorityReasoning = `Detected ${peopleCount} person cluster(s), ${criticalDamageCount} severe/critical damage zones, and ${blockedRoads.length} blocked access corridors.`;

    if (mode === 'live_ai') {
      const ai = getGeminiClient();
      const prioResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `As the Risk Prioritisation Agent for disaster "${disaster.title}" (${disaster.region}), evaluate these telemetry facts:
- Detections: ${detections.map((d) => `${d.objectClass} (${d.label})`).join('; ')}
- Damage: ${assessments.map((a) => `${a.targetCategory}: ${a.classification} (${a.damagePercent}%)`).join('; ')}
- Blocked roads: ${blockedRoads.map((r) => r.name).join(', ') || 'None reported'}
Assign priority ("Critical Priority", "High Priority", or "Normal Priority") and write a 2-sentence operational justification.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              priority: { type: Type.STRING },
              justification: { type: Type.STRING },
            },
            required: ['priority', 'justification'],
          },
        },
      });
      const prioJson = JSON.parse((prioResp.text ?? '{}').trim()) as {
        priority?: string;
        justification?: string;
      };
      if (
        prioJson.priority === 'Critical Priority' ||
        prioJson.priority === 'High Priority' ||
        prioJson.priority === 'Normal Priority'
      ) {
        priorityLevel = prioJson.priority;
      }
      if (prioJson.justification) {
        priorityReasoning = prioJson.justification;
      }
    } else {
      await pause(500);
    }

    updateStep(3, {
      status: 'Completed',
      reasoning: priorityReasoning,
      outputSummary: `Sector assigned ${priorityLevel}.`,
      durationMs: Date.now() - t3,
      completedAt: new Date().toISOString(),
    });

    // STEP 5: Emergency Response Planning Agent
    const t4 = Date.now();
    updateStep(4, {
      status: 'Processing',
      reasoning: 'Matching priority sector requirements against available ambulances, rescue boats, USAR teams, and passable routes...',
      startedAt: new Date().toISOString(),
    });

    const availableResources = db.data.emergencyResources.filter((r) => r.availableUnits > 0);
    const chosenResources = availableResources.slice(0, 3).map((r) => `2x ${r.name}`);
    const accessibleRouteLabel =
      accessibleRoads[0]?.name ?? 'Primary Arterial Staging Route (Verify Ground Clearance)';
    const routeWaypoints: [number, number][] = nearestHospital
      ? [
          [nearestHospital.hospital.lat, nearestHospital.hospital.lng],
          [file.lat, file.lng],
        ]
      : [
          [disaster.centerLat + 0.008, disaster.centerLng - 0.008],
          [file.lat, file.lng],
        ];

    let planExplanation = `${priorityReasoning} Recommending staged dispatch via ${accessibleRouteLabel} pending human commander authorization.`;

    if (mode === 'live_ai') {
      const ai = getGeminiClient();
      const planResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `As the Emergency Response Planning Agent, propose an emergency resource allocation for "${file.locationLabel}" (${priorityLevel}).
Available inventory: ${availableResources.map((r) => `${r.name} (${r.availableUnits} avail at ${r.baseLocation})`).join('; ')}.
Nearest hospital: ${nearestHospital?.hospital.name ?? 'Regional Trauma Centre'}.
Accessible route: ${accessibleRouteLabel}.
Return concise recommended resources list and a 2-sentence decision-support explanation emphasizing human approval before deployment.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedResources: { type: Type.ARRAY, items: { type: Type.STRING } },
              explanation: { type: Type.STRING },
            },
            required: ['recommendedResources', 'explanation'],
          },
        },
      });
      const planJson = JSON.parse((planResp.text ?? '{}').trim()) as {
        recommendedResources?: string[];
        explanation?: string;
      };
      if (planJson.recommendedResources && planJson.recommendedResources.length > 0) {
        chosenResources.splice(0, chosenResources.length, ...planJson.recommendedResources.slice(0, 4));
      }
      if (planJson.explanation) {
        planExplanation = planJson.explanation;
      }
    } else {
      await pause(500);
    }

    const newRec: ResponseRecommendation = {
      id: `rec-${Date.now()}`,
      disasterId,
      priority: priorityLevel,
      targetArea: file.locationLabel || disaster.region,
      lat: file.lat,
      lng: file.lng,
      recommendedResources: chosenResources,
      nearbyHospital: nearestHospital
        ? `${nearestHospital.hospital.name} (${nearestHospital.distKm.toFixed(1)} km)`
        : 'St. Jude Regional Trauma Centre',
      accessibleRoute: accessibleRouteLabel,
      routeWaypoints,
      explanation: planExplanation,
      approvalStatus: 'pending_human_approval',
      isSimulated: mode === 'demo_simulation',
      createdAt: new Date().toISOString(),
    };

    db.data.recommendations.unshift(newRec);

    updateStep(4, {
      status: 'Completed',
      reasoning: planExplanation,
      outputSummary: `Queued ${priorityLevel} deployment package (${chosenResources.length} resource groups) for human approval.`,
      durationMs: Date.now() - t4,
      completedAt: new Date().toISOString(),
    });

    // STEP 6: Report Generation Agent
    const t5 = Date.now();
    updateStep(5, {
      status: 'Processing',
      reasoning: 'Synthesizing multi-agent outputs into formal Disaster Assessment Report...',
      startedAt: new Date().toISOString(),
    });

    let reportSummary = `Multi-agent analysis of ${file.originalName} identified ${detections.length} detections and ${assessments.length} damage assessments. ${priorityLevel} response plan queued for human command sign-off.`;

    if (mode === 'live_ai') {
      const ai = getGeminiClient();
      const repResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `As the Report Generation Agent, write a crisp 3-sentence executive summary for disaster "${disaster.title}" combining:
- ${detections.length} detections
- ${assessments.length} damage classifications (top: ${assessments[0]?.classification ?? 'N/A'})
- Priority: ${priorityLevel}
- Recommended resources: ${chosenResources.join(', ')}
Explicitly note that AI findings serve as decision support pending field verification.`,
      });
      if (repResp.text) {
        reportSummary = repResp.text.trim();
      }
    } else {
      await pause(450);
    }

    const report: AssessmentReport = {
      id: `rep-${Date.now()}`,
      disasterId,
      title: `${disaster.title} — ${mode === 'live_ai' ? 'Live AI' : 'Simulated Demo'} Assessment`,
      overview: `Assessment run ${runId} covering ${file.locationLabel} (${file.lat.toFixed(4)}, ${file.lng.toFixed(4)}).`,
      aiSummary: reportSummary,
      totalDetections: detections.length,
      criticalLocationsCount: assessments.filter(
        (a) => a.classification === 'Critical damage' || a.classification === 'Severe damage'
      ).length,
      damageSummary:
        assessments.map((a) => `${a.targetCategory}: ${a.classification} (${a.damagePercent}%)`).join(' · ') ||
        'Damage baseline recorded',
      recommendationsCount: 1,
      generatedBy: `Report Generation Agent (${mode === 'live_ai' ? 'Gemini 4 Hydrogen' : 'Demo Simulation'})`,
      isSimulated: mode === 'demo_simulation',
      createdAt: new Date().toISOString(),
    };

    db.data.reports.unshift(report);

    updateStep(5, {
      status: 'Completed',
      reasoning: 'Compiled executive summary, georeferenced feature tables, and human-approval action log.',
      outputSummary: `Report ${report.id} published to Analytics & Reports.`,
      durationMs: Date.now() - t5,
      completedAt: new Date().toISOString(),
    });

    run.status = 'completed';
    run.completedAt = new Date().toISOString();
    db.save();
    broadcast({ type: 'agent_run_update', run });
    return run;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected agent pipeline failure.';
    const failedIdx = steps.findIndex((s) => s.status === 'Processing');
    if (failedIdx >= 0) {
      updateStep(failedIdx, {
        status: 'Failed',
        errorMessage: message,
        outputSummary: `Halted: ${message}`,
        completedAt: new Date().toISOString(),
      });
    }
    run.status = 'failed';
    run.completedAt = new Date().toISOString();
    db.save();
    broadcast({ type: 'agent_run_update', run });
    throw err;
  }
}
