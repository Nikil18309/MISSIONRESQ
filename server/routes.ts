import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import multer from 'multer';
import {
  hashPassword,
  requireAuth,
  requireRole,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  type AuthenticatedRequest,
  type StoredUser,
} from './auth';
import { db } from './db';
import { evaluateGeorefAccuracy, projectPixelToWgs84 } from './georef';
import {
  runLiveDamageAssessment,
  runLiveObjectDetection,
  runMultiAgentPipeline,
  type PipelineBroadcastFn,
} from './agents';
import type {
  CameraIntrinsics,
  Disaster,
  DisasterSeverity,
  DisasterType,
  ObjectDetection,
  UploadCategory,
  UploadedFileRecord,
  UserRole,
  VideoProcessingTask,
} from '../src/types';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.mp4',
  '.mov',
  '.geojson',
  '.json',
  '.csv',
  '.tif',
  '.tiff',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          `Unsupported file extension "${ext}". Allowed: JPG, JPEG, PNG, MP4, MOV, GeoJSON, CSV, TIFF/GeoTIFF.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const escaped = s.replace(/"/g, '""');
  // Prevent formula injection in spreadsheets
  if (/^[=+\-@]/.test(escaped)) {
    return `"'${escaped}"`;
  }
  return `"${escaped}"`;
}

export function createApiRouter(broadcast: PipelineBroadcastFn): express.Router {
  const router = express.Router();

  // Health
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'aegisgeo-command', timestamp: new Date().toISOString() });
  });

  // OpenAPI Spec & Interactive Swagger UI
  router.get('/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'AegisGeo Command API',
        version: '1.0.0',
        description:
          'REST API for satellite/UAV disaster ingestion, computer vision object detection, damage assessment, WGS84 georeferencing, multi-agent orchestration, and emergency response planning.',
      },
      paths: {
        '/api/auth/register': { post: { summary: 'Register user account with role' } },
        '/api/auth/login': { post: { summary: 'Authenticate user and issue Bearer token' } },
        '/api/auth/demo': { post: { summary: 'Start isolated Demonstration Mode session' } },
        '/api/disasters': {
          get: { summary: 'List monitored disasters' },
          post: { summary: 'Create a new disaster event' },
        },
        '/api/uploads': {
          get: { summary: 'List uploaded imagery, video, and geospatial files' },
          post: { summary: 'Upload satellite/UAV imagery, video, GeoJSON, CSV, or TIFF' },
        },
        '/api/analysis/detect': { post: { summary: 'Run AI object detection on uploaded image' } },
        '/api/analysis/video': { post: { summary: 'Process UAV video frames with annotations' } },
        '/api/analysis/damage': { post: { summary: 'Run before/after damage assessment' } },
        '/api/georef/calculate': { post: { summary: 'Project pixel coordinates to WGS84' } },
        '/api/georef/evaluate': { post: { summary: 'Evaluate accuracy vs ground-truth checkpoints' } },
        '/api/map-data': { get: { summary: 'Fetch map layers (areas, detections, facilities, roads)' } },
        '/api/agents/orchestrate': { post: { summary: 'Trigger 6-agent AI orchestration pipeline' } },
        '/api/recommendations/{id}/decision': { post: { summary: 'Human command approve/reject plan' } },
        '/api/export/geojson': { get: { summary: 'Export detections & areas as GeoJSON' } },
        '/api/export/csv': { get: { summary: 'Export georeferenced detections as CSV' } },
      },
    });
  });

  router.get('/docs', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AegisGeo Command — API Documentation</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0a1628; color: #e2e8f0; margin: 0; padding: 32px; }
    .wrap { max-width: 920px; margin: 0 auto; }
    h1 { font-size: 24px; margin-bottom: 6px; }
    p { color: #94a3b8; }
    .endpoint { background: #10203a; border: 1px solid #1e3354; border-radius: 8px; padding: 14px 18px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; }
    .method { font-family: monospace; font-weight: 700; padding: 3px 8px; border-radius: 4px; font-size: 12px; margin-right: 12px; }
    .GET { background: #166534; color: #dcfce7; }
    .POST { background: #1d4ed8; color: #dbeafe; }
    .PATCH { background: #b45309; color: #fef3c7; }
    code { font-family: monospace; font-size: 13px; color: #f8fafc; }
    a { color: #60a5fa; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>AegisGeo Command — REST API Specification</h1>
    <p>OpenAPI 3.0 schema available at <a href="/api/openapi.json">/api/openapi.json</a></p>
    <div id="list"></div>
  </div>
  <script>
    fetch('/api/openapi.json').then(r => r.json()).then(spec => {
      const el = document.getElementById('list');
      Object.entries(spec.paths).forEach(([p, methods]) => {
        Object.entries(methods).forEach(([m, info]) => {
          const row = document.createElement('div');
          row.className = 'endpoint';
          const left = document.createElement('div');
          const badge = document.createElement('span');
          badge.className = 'method ' + m.toUpperCase();
          badge.textContent = m.toUpperCase();
          const code = document.createElement('code');
          code.textContent = p;
          left.appendChild(badge);
          left.appendChild(code);
          const right = document.createElement('span');
          right.textContent = info.summary;
          right.style.color = '#cbd5e1';
          right.style.fontSize = '13px';
          row.appendChild(left);
          row.appendChild(right);
          el.appendChild(row);
        });
      });
    });
  </script>
</body>
</html>`);
  });

  // ---------------- AUTHENTICATION ----------------

  router.post('/auth/register', (req, res) => {
    const { name, email, password, role, organization } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      name.trim().length < 2 ||
      !email.includes('@') ||
      password.length < 8
    ) {
      res.status(400).json({
        error: 'Provide a valid name, email address, and password (minimum 8 characters).',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (db.data.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const validRoles: UserRole[] = ['administrator', 'officer', 'responder'];
    const assignedRole: UserRole = validRoles.includes(role) ? role : 'officer';

    const newUser: StoredUser = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: normalizedEmail,
      role: assignedRole,
      organization:
        typeof organization === 'string' && organization.trim()
          ? organization.trim()
          : 'Regional Disaster Management Agency',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    db.data.users.push(newUser);
    db.logActivity(newUser.email, newUser.role, 'USER_REGISTERED', newUser.organization);

    const token = signSessionToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
    });

    res.status(201).json({ token, user: toPublicUser(newUser) });
  });

  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.data.users.find((u) => u.email === normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    db.logActivity(user.email, user.role, 'USER_LOGIN', 'Command Session');
    res.json({ token, user: toPublicUser(user) });
  });

  router.post('/auth/demo', (req, res) => {
    const requestedRole = req.body?.role;
    const validRoles: UserRole[] = ['administrator', 'officer', 'responder'];
    const role: UserRole = validRoles.includes(requestedRole) ? requestedRole : 'officer';

    const roleLabels: Record<UserRole, string> = {
      administrator: 'Demo System Administrator',
      officer: 'Demo Disaster Management Officer',
      responder: 'Demo Emergency Response Lead',
    };

    const demoUser = {
      id: `demo-${role}`,
      name: roleLabels[role],
      email: `demo-${role}@aegisgeo.local`,
      role,
      organization: 'Demonstration Command Centre (Simulated Dataset)',
      createdAt: new Date().toISOString(),
    };

    const token = signSessionToken({
      userId: demoUser.id,
      email: demoUser.email,
      role: demoUser.role,
    });

    db.logActivity(demoUser.email, demoUser.role, 'DEMO_SESSION_STARTED', roleLabels[role]);
    res.json({ token, user: demoUser, isDemo: true });
  });

  router.post('/auth/recover-request', (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Enter a valid registered email address.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = db.data.users.find((u) => u.email === normalizedEmail);
    if (!user) {
      res.json({
        message: 'If an account matches that email, a recovery token has been issued.',
      });
      return;
    }

    const rawToken = crypto.randomBytes(16).toString('hex');
    user.recoveryTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.recoveryExpiresAt = Date.now() + 15 * 60 * 1000;
    db.save();

    res.json({
      message: 'One-time password recovery token generated (valid 15 minutes).',
      previewRecoveryToken: rawToken,
    });
  });

  router.post('/auth/recover-reset', (req, res) => {
    const { email, token, newPassword } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof token !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8
    ) {
      res.status(400).json({ error: 'Valid email, recovery token, and 8+ char password required.' });
      return;
    }

    const user = db.data.users.find((u) => u.email === email.trim().toLowerCase());
    if (!user || !user.recoveryTokenHash || !user.recoveryExpiresAt || user.recoveryExpiresAt < Date.now()) {
      res.status(400).json({ error: 'Recovery token is invalid or expired.' });
      return;
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    if (tokenHash !== user.recoveryTokenHash) {
      res.status(400).json({ error: 'Recovery token mismatch.' });
      return;
    }

    user.passwordHash = hashPassword(newPassword);
    delete user.recoveryTokenHash;
    delete user.recoveryExpiresAt;
    db.logActivity(user.email, user.role, 'PASSWORD_RESET', 'Account Recovery');
    res.json({ message: 'Password updated. You may now sign in.' });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const stored = db.data.users.find((u) => u.id === auth.userId);
    if (stored) {
      res.json({ user: toPublicUser(stored) });
      return;
    }
    if (auth.userId.startsWith('demo-')) {
      res.json({
        user: {
          id: auth.userId,
          name: `Demo ${auth.role.charAt(0).toUpperCase() + auth.role.slice(1)}`,
          email: auth.email,
          role: auth.role,
          organization: 'Demonstration Command Centre (Simulated Dataset)',
          createdAt: new Date().toISOString(),
        },
        isDemo: true,
      });
      return;
    }
    res.status(404).json({ error: 'Account not found.' });
  });

  // ---------------- DISASTERS ----------------

  router.get('/disasters', requireAuth, (_req, res) => {
    res.json({ disasters: db.data.disasters });
  });

  router.post(
    '/disasters',
    requireAuth,
    requireRole(['administrator', 'officer']),
    (req: AuthenticatedRequest, res) => {
      const { title, type, severity, region, centerLat, centerLng, affectedPopulationEstimate } =
        req.body ?? {};
      if (typeof title !== 'string' || title.trim().length < 3) {
        res.status(400).json({ error: 'Disaster title is required.' });
        return;
      }

      const validTypes: DisasterType[] = ['flood', 'earthquake', 'cyclone', 'landslide', 'wildfire'];
      const validSev: DisasterSeverity[] = ['low', 'moderate', 'severe', 'critical'];

      const disaster: Disaster = {
        id: `dis-${Date.now()}`,
        title: title.trim(),
        type: validTypes.includes(type) ? type : 'flood',
        severity: validSev.includes(severity) ? severity : 'severe',
        status: 'active',
        region: typeof region === 'string' && region.trim() ? region.trim() : 'Operational Sector',
        centerLat: Number(centerLat) || 13.0827,
        centerLng: Number(centerLng) || 80.2707,
        affectedPopulationEstimate: Math.max(0, Number(affectedPopulationEstimate) || 1200),
        affectedAreaKm2: 2.5,
        occurredAt: new Date().toISOString(),
        createdBy: req.authUser!.email,
        isSimulated: false,
      };

      db.data.disasters.unshift(disaster);
      db.logActivity(req.authUser!.email, req.authUser!.role, 'DISASTER_CREATED', disaster.title);
      res.status(201).json({ disaster });
    }
  );

  // ---------------- FILE UPLOADS ----------------

  router.get('/uploads', requireAuth, (_req, res) => {
    res.json({ files: db.data.uploadedFiles });
  });

  router.post(
    '/uploads',
    requireAuth,
    requireRole(['administrator', 'officer', 'responder']),
    (req: AuthenticatedRequest, res) => {
      upload.array('files', 10)(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
          return;
        }

        const files = (req.files as Express.Multer.File[]) ?? [];
        if (files.length === 0) {
          res.status(400).json({ error: 'Select at least one valid file to upload.' });
          return;
        }

        const body = req.body ?? {};
        const disasterId =
          typeof body.disasterId === 'string' &&
          db.data.disasters.some((d) => d.id === body.disasterId)
            ? body.disasterId
            : db.data.disasters[0]?.id ?? 'dis-flood-01';

        const validCats: UploadCategory[] = [
          'satellite',
          'uav_image',
          'uav_video',
          'before_image',
          'after_image',
          'geospatial',
          'metadata',
        ];
        const category: UploadCategory = validCats.includes(body.category)
          ? body.category
          : 'uav_image';

        const lat = Number(body.lat) || 13.0842;
        const lng = Number(body.lng) || 80.2741;

        const intrinsics: CameraIntrinsics = {
          focalLengthMm: Number(body.focalLengthMm) || 24,
          sensorWidthMm: Number(body.sensorWidthMm) || 23.5,
          sensorHeightMm: Number(body.sensorHeightMm) || 15.6,
          imageWidthPx: Number(body.imageWidthPx) || 1920,
          imageHeightPx: Number(body.imageHeightPx) || 1080,
          yawDeg: Number(body.yawDeg) || 0,
          pitchDeg: Number(body.pitchDeg) || 20,
          rollDeg: Number(body.rollDeg) || 0,
          altitudeM: Number(body.altitudeM) || 120,
        };

        const createdRecords: UploadedFileRecord[] = [];

        for (const f of files) {
          const ext = path.extname(f.originalname).toLowerCase();
          let fileCategory = category;
          if (ext === '.mp4' || ext === '.mov') fileCategory = 'uav_video';
          if (ext === '.geojson' || ext === '.json' || ext === '.tif' || ext === '.tiff') {
            fileCategory = 'geospatial';
          }
          if (ext === '.csv') fileCategory = 'metadata';

          const record: UploadedFileRecord = {
            id: `file-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            disasterId,
            filename: f.filename,
            originalName: f.originalname,
            mimeType: f.mimetype || 'application/octet-stream',
            sizeBytes: f.size,
            category: fileCategory,
            captureTime:
              typeof body.captureTime === 'string' && body.captureTime
                ? body.captureTime
                : new Date().toISOString(),
            locationLabel:
              typeof body.locationLabel === 'string' && body.locationLabel.trim()
                ? body.locationLabel.trim()
                : 'Uploaded Field Sector',
            lat,
            lng,
            cameraIntrinsics: intrinsics,
            url: `/uploads/${f.filename}`,
            isSimulated: false,
            uploadedBy: req.authUser!.email,
            createdAt: new Date().toISOString(),
          };

          // If GeoJSON uploaded, ingest polygon features into affectedAreas
          if (ext === '.geojson' || ext === '.json') {
            try {
              const rawGeo = JSON.parse(fs.readFileSync(f.path, 'utf8'));
              const features = Array.isArray(rawGeo?.features) ? rawGeo.features : [];
              features.slice(0, 10).forEach((feat: { properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: number[][][] } }, idx: number) => {
                if (feat?.geometry?.type === 'Polygon' && Array.isArray(feat.geometry.coordinates?.[0])) {
                  const ring = feat.geometry.coordinates[0].map(
                    (pt) => [Number(pt[1]), Number(pt[0])] as [number, number]
                  );
                  db.data.affectedAreas.unshift({
                    id: `area-up-${Date.now()}-${idx}`,
                    disasterId,
                    name: String(feat.properties?.name || `${f.originalname} Feature ${idx + 1}`),
                    riskLevel: 'high',
                    areaKm2: Number(feat.properties?.areaKm2) || 1.8,
                    populationEstimate: Number(feat.properties?.population) || 1500,
                    coordinates: ring,
                    isSimulated: false,
                  });
                }
              });
            } catch {
              // Ignore non-FeatureCollection JSON
            }
          }

          db.data.uploadedFiles.unshift(record);
          createdRecords.push(record);
        }

        db.logActivity(
          req.authUser!.email,
          req.authUser!.role,
          'FILES_UPLOADED',
          `${createdRecords.length} file(s) -> ${disasterId}`
        );
        res.status(201).json({ files: createdRecords });
      });
    }
  );

  // ---------------- AI OBJECT DETECTION & VIDEO ANALYSIS ----------------

  router.get('/detections', requireAuth, (req, res) => {
    const disasterId = typeof req.query.disasterId === 'string' ? req.query.disasterId : null;
    const list = disasterId
      ? db.data.objectDetections.filter((d) => d.disasterId === disasterId)
      : db.data.objectDetections;
    res.json({ detections: list });
  });

  router.patch(
    '/detections/:id/verify',
    requireAuth,
    requireRole(['administrator', 'officer']),
    (req: AuthenticatedRequest, res) => {
      const det = db.data.objectDetections.find((d) => d.id === req.params.id);
      if (!det) {
        res.status(404).json({ error: 'Detection record not found.' });
        return;
      }
      det.verificationStatus =
        req.body?.status === 'ai_estimate' ? 'ai_estimate' : 'field_verified';
      db.logActivity(
        req.authUser!.email,
        req.authUser!.role,
        'DETECTION_VERIFIED',
        `${det.id} (${det.verificationStatus})`
      );
      res.json({ detection: det });
    }
  );

  router.post('/analysis/detect', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { fileId, mode } = req.body ?? {};
    const file = db.data.uploadedFiles.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'Image file record not found.' });
      return;
    }

    try {
      if (mode === 'demo_simulation') {
        const existing = db.data.objectDetections.filter((d) => d.fileId === file.id);
        if (existing.length > 0) {
          res.json({ detections: existing, mode: 'demo_simulation' });
          return;
        }
        const geo = projectPixelToWgs84({
          uavLat: file.lat,
          uavLng: file.lng,
          intrinsics: file.cameraIntrinsics,
          normX: 500,
          normY: 500,
        });
        const simDet: ObjectDetection = {
          id: `det-sim-${Date.now()}`,
          disasterId: file.disasterId,
          fileId: file.id,
          objectClass: 'damaged_infrastructure',
          label: 'Simulated Demo Infrastructure Footprint',
          confidence: 0.9,
          bbox: [280, 260, 720, 740],
          timestampSec: null,
          lat: geo.lat,
          lng: geo.lng,
          positionalAccuracyM: geo.estimatedUncertaintyM,
          verificationStatus: 'ai_estimate',
          isSimulated: true,
          createdAt: new Date().toISOString(),
        };
        db.data.objectDetections.unshift(simDet);
        db.save();
        res.json({ detections: [simDet], mode: 'demo_simulation' });
        return;
      }

      const detections = await runLiveObjectDetection(file);
      db.data.objectDetections.unshift(...detections);
      db.logActivity(
        req.authUser!.email,
        req.authUser!.role,
        'LIVE_OBJECT_DETECTION',
        `${file.originalName} (${detections.length} detections)`
      );
      res.json({ detections, mode: 'live_ai' });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Object detection execution failed.',
      });
    }
  });

  router.get('/video-tasks', requireAuth, (_req, res) => {
    res.json({ tasks: db.data.videoTasks });
  });

  router.post('/analysis/video', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { fileId, frames, mode } = req.body ?? {};
    const file = db.data.uploadedFiles.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'Video file record not found.' });
      return;
    }
    if (!Array.isArray(frames) || frames.length === 0) {
      res.status(400).json({ error: 'No extracted video frames were supplied for processing.' });
      return;
    }

    const limitedFrames = frames.slice(0, 6) as Array<{
      frameIndex: number;
      timestampSec: number;
      imageBase64: string;
      mimeType: string;
    }>;

    try {
      const frameDetections: VideoProcessingTask['frameDetections'] = [];
      let totalCount = 0;

      for (const frame of limitedFrames) {
        let dets: ObjectDetection[] = [];
        if (mode === 'demo_simulation') {
          const shift = (frame.frameIndex % 4) * 35;
          const geo = projectPixelToWgs84({
            uavLat: file.lat,
            uavLng: file.lng,
            intrinsics: file.cameraIntrinsics,
            normX: 460 + shift,
            normY: 510,
          });
          dets = [
            {
              id: `vdet-sim-${Date.now()}-${frame.frameIndex}`,
              disasterId: file.disasterId,
              fileId: file.id,
              objectClass: frame.frameIndex % 2 === 0 ? 'vehicle' : 'person',
              label:
                frame.frameIndex % 2 === 0
                  ? 'Simulated UAV Frame Vehicle Track'
                  : 'Simulated UAV Frame Responder Track',
              confidence: 0.89,
              bbox: [360, 260 + shift, 590, 520 + shift],
              timestampSec: frame.timestampSec,
              lat: geo.lat,
              lng: geo.lng,
              positionalAccuracyM: geo.estimatedUncertaintyM,
              verificationStatus: 'ai_estimate',
              isSimulated: true,
              createdAt: new Date().toISOString(),
            },
          ];
        } else {
          dets = await runLiveObjectDetection(
            file,
            frame.timestampSec,
            frame.imageBase64,
            frame.mimeType || 'image/jpeg'
          );
        }

        totalCount += dets.length;
        frameDetections.push({
          frameIndex: frame.frameIndex,
          timestampSec: frame.timestampSec,
          detections: dets,
        });
        db.data.objectDetections.unshift(...dets);
      }

      const task: VideoProcessingTask = {
        id: `vtask-${Date.now()}`,
        disasterId: file.disasterId,
        fileId: file.id,
        fileName: file.originalName,
        status: 'completed',
        totalFrames: limitedFrames.length,
        processedFrames: limitedFrames.length,
        fps: 1,
        detectionsCount: totalCount,
        frameDetections,
        createdAt: new Date().toISOString(),
      };

      db.data.videoTasks.unshift(task);
      db.logActivity(
        req.authUser!.email,
        req.authUser!.role,
        'VIDEO_ANALYSIS_COMPLETED',
        `${file.originalName} (${limitedFrames.length} sampled frames, ${totalCount} detections)`
      );
      res.json({ task });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Video frame analysis failed.',
      });
    }
  });

  // ---------------- DAMAGE ASSESSMENT ----------------

  router.get('/damage-assessments', requireAuth, (_req, res) => {
    res.json({ assessments: db.data.damageAssessments });
  });

  router.post('/analysis/damage', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { disasterId, afterFileId, beforeFileId, mode } = req.body ?? {};
    const afterFile = db.data.uploadedFiles.find((f) => f.id === afterFileId);
    const beforeFile = beforeFileId
      ? db.data.uploadedFiles.find((f) => f.id === beforeFileId) ?? null
      : null;

    if (!afterFile) {
      res.status(404).json({ error: 'After-disaster imagery file not found.' });
      return;
    }

    try {
      if (mode === 'demo_simulation') {
        const existing = db.data.damageAssessments.filter(
          (a) => a.disasterId === (disasterId || afterFile.disasterId)
        );
        res.json({ assessments: existing, mode: 'demo_simulation' });
        return;
      }

      const assessments = await runLiveDamageAssessment(
        disasterId || afterFile.disasterId,
        afterFile,
        beforeFile
      );
      db.data.damageAssessments.unshift(...assessments);
      db.logActivity(
        req.authUser!.email,
        req.authUser!.role,
        'DAMAGE_ASSESSMENT_RUN',
        `${afterFile.originalName} (${assessments.length} assessments)`
      );
      res.json({ assessments, mode: 'live_ai' });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Damage assessment failed.',
      });
    }
  });

  router.patch(
    '/damage-assessments/:id/verify',
    requireAuth,
    requireRole(['administrator', 'officer']),
    (req: AuthenticatedRequest, res) => {
      const assessment = db.data.damageAssessments.find((a) => a.id === req.params.id);
      if (!assessment) {
        res.status(404).json({ error: 'Damage assessment not found.' });
        return;
      }
      assessment.verificationStatus = 'field_verified';
      if (typeof req.body?.fieldNotes === 'string') {
        assessment.fieldNotes = req.body.fieldNotes.trim();
      }
      db.logActivity(
        req.authUser!.email,
        req.authUser!.role,
        'DAMAGE_FIELD_VERIFIED',
        assessment.id
      );
      res.json({ assessment });
    }
  );

  // ---------------- GEOREFERENCING ----------------

  router.post('/georef/calculate', requireAuth, (req, res) => {
    const { uavLat, uavLng, intrinsics, normX, normY } = req.body ?? {};
    const result = projectPixelToWgs84({
      uavLat: Number(uavLat) || 13.0842,
      uavLng: Number(uavLng) || 80.2741,
      intrinsics: {
        focalLengthMm: Number(intrinsics?.focalLengthMm) || 24,
        sensorWidthMm: Number(intrinsics?.sensorWidthMm) || 23.5,
        sensorHeightMm: Number(intrinsics?.sensorHeightMm) || 15.6,
        imageWidthPx: Number(intrinsics?.imageWidthPx) || 1400,
        imageHeightPx: Number(intrinsics?.imageHeightPx) || 1050,
        yawDeg: Number(intrinsics?.yawDeg) || 0,
        pitchDeg: Number(intrinsics?.pitchDeg) || 25,
        rollDeg: Number(intrinsics?.rollDeg) || 0,
        altitudeM: Number(intrinsics?.altitudeM) || 120,
      },
      normX: Number(normX) ?? 500,
      normY: Number(normY) ?? 500,
    });
    res.json({ georeference: result });
  });

  router.get('/georef/evaluate', requireAuth, (_req, res) => {
    const report = evaluateGeorefAccuracy(db.data.groundTruthCheckpoints);
    res.json(report);
  });

  router.post('/georef/evaluate', requireAuth, (req: AuthenticatedRequest, res) => {
    const { label, trueLat, trueLng, estimatedLat, estimatedLng, sourceMethod } = req.body ?? {};
    if (
      typeof label !== 'string' ||
      !Number.isFinite(Number(trueLat)) ||
      !Number.isFinite(Number(trueLng)) ||
      !Number.isFinite(Number(estimatedLat)) ||
      !Number.isFinite(Number(estimatedLng))
    ) {
      res.status(400).json({ error: 'Valid checkpoint label and ground-truth/estimated coordinates required.' });
      return;
    }

    const single = evaluateGeorefAccuracy([
      {
        id: `gcp-${Date.now()}`,
        label: label.trim(),
        trueLat: Number(trueLat),
        trueLng: Number(trueLng),
        estimatedLat: Number(estimatedLat),
        estimatedLng: Number(estimatedLng),
        sourceMethod: typeof sourceMethod === 'string' && sourceMethod.trim() ? sourceMethod.trim() : 'Field GPS Checkpoint',
      },
    ]);

    db.data.groundTruthCheckpoints.unshift(single.checkpoints[0]);
    db.logActivity(
      req.authUser!.email,
      req.authUser!.role,
      'GEOREF_CHECKPOINT_EVALUATED',
      `${label.trim()} (${single.checkpoints[0].errorMeters}m)`
    );

    const fullReport = evaluateGeorefAccuracy(db.data.groundTruthCheckpoints);
    res.status(201).json(fullReport);
  });

  // ---------------- MAP DATA ----------------

  router.get('/map-data', requireAuth, (_req, res) => {
    res.json({
      disasters: db.data.disasters,
      detections: db.data.objectDetections,
      affectedAreas: db.data.affectedAreas,
      facilities: db.data.facilities,
      roadSegments: db.data.roadSegments,
      resources: db.data.emergencyResources,
      recommendations: db.data.recommendations,
    });
  });

  // ---------------- AGENTIC AI ORCHESTRATION ----------------

  router.get('/agents/runs', requireAuth, (_req, res) => {
    res.json({ runs: db.data.agentRuns });
  });

  router.post('/agents/orchestrate', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { disasterId, fileId, beforeFileId, mode } = req.body ?? {};
    if (!disasterId || !fileId) {
      res.status(400).json({ error: 'disasterId and fileId are required to start agent orchestration.' });
      return;
    }

    const pipelineMode = mode === 'demo_simulation' ? 'demo_simulation' : 'live_ai';
    db.logActivity(
      req.authUser!.email,
      req.authUser!.role,
      'AGENT_PIPELINE_STARTED',
      `${pipelineMode} on ${fileId}`
    );

    try {
      const run = await runMultiAgentPipeline({
        disasterId,
        fileId,
        beforeFileId: beforeFileId || null,
        triggeredBy: req.authUser!.email,
        mode: pipelineMode,
        broadcast,
      });
      res.json({ run });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Multi-agent pipeline halted.',
        runs: db.data.agentRuns,
      });
    }
  });

  // ---------------- EMERGENCY RESOURCES & RECOMMENDATIONS ----------------

  router.get('/resources', requireAuth, (_req, res) => {
    res.json({ resources: db.data.emergencyResources });
  });

  router.get('/recommendations', requireAuth, (_req, res) => {
    res.json({ recommendations: db.data.recommendations });
  });

  router.post(
    '/recommendations/:id/decision',
    requireAuth,
    requireRole(['administrator', 'officer']),
    (req: AuthenticatedRequest, res) => {
      const rec = db.data.recommendations.find((r) => r.id === req.params.id);
      if (!rec) {
        res.status(404).json({ error: 'Recommendation not found.' });
        return;
      }

      const decision = req.body?.decision;
      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'Decision must be "approved" or "rejected".' });
        return;
      }

      if (rec.approvalStatus !== 'approved' && decision === 'approved') {
        // Allocate matching units if available
        const primaryMatch = db.data.emergencyResources.find(
          (r) =>
            r.availableUnits > 0 &&
            rec.recommendedResources.some((txt) =>
              txt.toLowerCase().includes(r.type.replace('_', ' ')) ||
              txt.toLowerCase().includes(r.name.split(' ')[0].toLowerCase())
            )
        );
        if (primaryMatch && primaryMatch.availableUnits > 0) {
          primaryMatch.availableUnits = Math.max(0, primaryMatch.availableUnits - 1);
          primaryMatch.status = primaryMatch.availableUnits === 0 ? 'deployed' : 'available';
        }
      }

      rec.approvalStatus = decision;
      rec.approvedBy = req.authUser!.email;
      rec.approvedAt = new Date().toISOString();

      db.logActivity(
        req.authUser!.email,
        req.authUser!.role,
        `RESPONSE_PLAN_${decision.toUpperCase()}`,
        rec.targetArea
      );

      res.json({ recommendation: rec, resources: db.data.emergencyResources });
    }
  );

  // ---------------- REPORTS & EXPORTS ----------------

  router.get('/reports', requireAuth, (_req, res) => {
    res.json({ reports: db.data.reports });
  });

  router.get('/export/geojson', requireAuth, (req, res) => {
    const disasterId = typeof req.query.disasterId === 'string' ? req.query.disasterId : null;
    const detections = disasterId
      ? db.data.objectDetections.filter((d) => d.disasterId === disasterId)
      : db.data.objectDetections;
    const areas = disasterId
      ? db.data.affectedAreas.filter((a) => a.disasterId === disasterId)
      : db.data.affectedAreas;

    const featureCollection = {
      type: 'FeatureCollection',
      generatedAt: new Date().toISOString(),
      features: [
        ...detections.map((d) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
          properties: {
            featureType: 'object_detection',
            id: d.id,
            disasterId: d.disasterId,
            objectClass: d.objectClass,
            label: d.label,
            confidence: d.confidence,
            positionalAccuracyM: d.positionalAccuracyM,
            verificationStatus: d.verificationStatus,
            isSimulated: d.isSimulated,
            createdAt: d.createdAt,
          },
        })),
        ...areas.map((a) => ({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[...a.coordinates.map(([lat, lng]) => [lng, lat]), [a.coordinates[0][1], a.coordinates[0][0]]]],
          },
          properties: {
            featureType: 'affected_area',
            id: a.id,
            name: a.name,
            riskLevel: a.riskLevel,
            areaKm2: a.areaKm2,
            populationEstimate: a.populationEstimate,
          },
        })),
      ],
    };

    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aegisgeo_detections.geojson"');
    res.send(JSON.stringify(featureCollection, null, 2));
  });

  router.get('/export/csv', requireAuth, (req, res) => {
    const disasterId = typeof req.query.disasterId === 'string' ? req.query.disasterId : null;
    const detections = disasterId
      ? db.data.objectDetections.filter((d) => d.disasterId === disasterId)
      : db.data.objectDetections;

    const header = [
      'id',
      'disaster_id',
      'object_class',
      'label',
      'confidence',
      'latitude',
      'longitude',
      'accuracy_m',
      'verification_status',
      'is_simulated',
      'created_at',
    ].join(',');

    const rows = detections.map((d) =>
      [
        d.id,
        d.disasterId,
        d.objectClass,
        d.label,
        d.confidence,
        d.lat,
        d.lng,
        d.positionalAccuracyM,
        d.verificationStatus,
        d.isSimulated,
        d.createdAt,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aegisgeo_georef_detections.csv"');
    res.send([header, ...rows].join('\n'));
  });

  // ---------------- SYSTEM & AUDIT ----------------

  router.get('/activity-logs', requireAuth, (_req, res) => {
    res.json({ logs: db.data.activityLogs });
  });

  router.get(
    '/system/backup',
    requireAuth,
    requireRole(['administrator']),
    (req: AuthenticatedRequest, res) => {
      const safeSnapshot = {
        exportedAt: new Date().toISOString(),
        exportedBy: req.authUser!.email,
        disasters: db.data.disasters,
        uploadedFiles: db.data.uploadedFiles,
        objectDetections: db.data.objectDetections,
        damageAssessments: db.data.damageAssessments,
        affectedAreas: db.data.affectedAreas,
        emergencyResources: db.data.emergencyResources,
        recommendations: db.data.recommendations,
        reports: db.data.reports,
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="aegisgeo_backup.json"');
      res.send(JSON.stringify(safeSnapshot, null, 2));
    }
  );

  router.post('/system/demo-reset', requireAuth, (req: AuthenticatedRequest, res) => {
    db.resetDemoData();
    db.logActivity(req.authUser!.email, req.authUser!.role, 'DEMO_DATASET_RESET', 'System Baseline');
    res.json({ message: 'Demonstration dataset restored to baseline.' });
  });

  return router;
}
