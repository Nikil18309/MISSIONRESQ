import { jsPDF } from 'jspdf';
import type {
  AssessmentReport,
  DamageAssessment,
  Disaster,
  ObjectDetection,
  ResponseRecommendation,
} from './types';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errMessage = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) errMessage = body.error;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(errMessage);
  }

  return res.json() as Promise<T>;
}

export async function downloadAuthenticatedFile(url: string, filename: string): Promise<void> {
  const headers = new Headers();
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function generatePdfReport(params: {
  report?: AssessmentReport;
  disaster?: Disaster;
  detections: ObjectDetection[];
  assessments: DamageAssessment[];
  recommendations: ResponseRecommendation[];
}): void {
  const { report, disaster, detections, assessments, recommendations } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  const addWrapped = (text: string, size = 10, bold = false, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, 500);
    for (const line of lines) {
      if (y > 770) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, 48, y);
      y += size * 1.45;
    }
  };

  addWrapped('AEGISGEO COMMAND — DISASTER ASSESSMENT REPORT', 15, true, [10, 22, 40]);
  addWrapped(
    `Generated: ${new Date().toISOString()} | Notice: AI outputs are decision-support estimates pending field verification.`,
    9,
    false,
    [100, 116, 139]
  );
  y += 10;

  if (report) {
    addWrapped(report.title, 13, true, [15, 23, 42]);
    addWrapped(report.overview, 10);
    y += 6;
    addWrapped('AI Executive Summary', 11, true, [29, 78, 216]);
    addWrapped(report.aiSummary, 10);
    y += 10;
  } else if (disaster) {
    addWrapped(`${disaster.title} (${disaster.region})`, 13, true, [15, 23, 42]);
    addWrapped(
      `Type: ${disaster.type} | Severity: ${disaster.severity} | Affected Area: ${disaster.affectedAreaKm2} km2 | Est. Population: ${disaster.affectedPopulationEstimate.toLocaleString()}`,
      10
    );
    y += 10;
  }

  addWrapped(`Detected Objects (${detections.length})`, 12, true, [15, 23, 42]);
  detections.slice(0, 15).forEach((d, idx) => {
    addWrapped(
      `${idx + 1}. [${d.objectClass}] ${d.label} — Conf: ${(d.confidence * 100).toFixed(0)}% | WGS84: ${d.lat.toFixed(5)}, ${d.lng.toFixed(5)} (±${d.positionalAccuracyM}m) | ${d.verificationStatus === 'field_verified' ? 'Field Verified' : 'AI Estimate'}${d.isSimulated ? ' [Simulated]' : ''}`,
      9
    );
  });
  y += 10;

  addWrapped(`Damage Assessments (${assessments.length})`, 12, true, [15, 23, 42]);
  assessments.slice(0, 12).forEach((a, idx) => {
    addWrapped(
      `${idx + 1}. ${a.targetCategory} — ${a.classification} (${a.damagePercent}% · ${a.affectedAreaKm2} km2) | ${a.summary}`,
      9
    );
  });
  y += 10;

  addWrapped(`Emergency Response Recommendations (${recommendations.length})`, 12, true, [15, 23, 42]);
  recommendations.slice(0, 12).forEach((r, idx) => {
    addWrapped(
      `${idx + 1}. [${r.priority}] ${r.targetArea} — Status: ${r.approvalStatus.replace(/_/g, ' ')} | Resources: ${r.recommendedResources.join(', ')} | Route: ${r.accessibleRoute}`,
      9
    );
  });

  const filename = report
    ? `${report.id}_disaster_report.pdf`
    : `aegisgeo_assessment_${Date.now()}.pdf`;
  doc.save(filename);
}
