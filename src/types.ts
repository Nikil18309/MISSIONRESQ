export type UserRole = 'administrator' | 'officer' | 'responder';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  createdAt: string;
}

export type DisasterType = 'flood' | 'earthquake' | 'cyclone' | 'landslide' | 'wildfire';
export type DisasterSeverity = 'low' | 'moderate' | 'severe' | 'critical';
export type DisasterStatus = 'active' | 'monitoring' | 'contained';

export interface Disaster {
  id: string;
  title: string;
  type: DisasterType;
  severity: DisasterSeverity;
  status: DisasterStatus;
  region: string;
  centerLat: number;
  centerLng: number;
  affectedPopulationEstimate: number;
  affectedAreaKm2: number;
  occurredAt: string;
  createdBy: string;
  isSimulated: boolean;
}

export type UploadCategory =
  | 'satellite'
  | 'uav_image'
  | 'uav_video'
  | 'before_image'
  | 'after_image'
  | 'geospatial'
  | 'metadata';

export interface CameraIntrinsics {
  focalLengthMm: number;
  sensorWidthMm: number;
  sensorHeightMm: number;
  imageWidthPx: number;
  imageHeightPx: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  altitudeM: number;
}

export interface UploadedFileRecord {
  id: string;
  disasterId: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  category: UploadCategory;
  captureTime: string;
  locationLabel: string;
  lat: number;
  lng: number;
  cameraIntrinsics: CameraIntrinsics;
  url: string;
  isSimulated: boolean;
  uploadedBy: string;
  createdAt: string;
}

export type DetectionClass =
  | 'person'
  | 'vehicle'
  | 'building'
  | 'road'
  | 'flooded_region'
  | 'damaged_infrastructure';

export interface ObjectDetection {
  id: string;
  disasterId: string;
  fileId: string;
  objectClass: DetectionClass;
  label: string;
  confidence: number;
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 space */
  bbox: [number, number, number, number];
  timestampSec: number | null;
  lat: number;
  lng: number;
  positionalAccuracyM: number;
  verificationStatus: 'ai_estimate' | 'field_verified';
  isSimulated: boolean;
  createdAt: string;
}

export type DamageClassification =
  | 'No visible damage'
  | 'Low damage'
  | 'Moderate damage'
  | 'Severe damage'
  | 'Critical damage';

export interface DamageAssessment {
  id: string;
  disasterId: string;
  beforeFileId: string | null;
  afterFileId: string;
  targetCategory: 'building' | 'road' | 'flood_building' | 'flood_road' | 'infrastructure' | 'land_surface';
  classification: DamageClassification;
  affectedAreaKm2: number;
  damagePercent: number;
  confidence: number;
  summary: string;
  verificationStatus: 'ai_estimate' | 'field_verified';
  fieldNotes?: string;
  isSimulated: boolean;
  createdAt: string;
}

export interface AffectedAreaGeoJSON {
  id: string;
  disasterId: string;
  name: string;
  riskLevel: 'critical' | 'high' | 'moderate' | 'low';
  areaKm2: number;
  populationEstimate: number;
  coordinates: [number, number][]; // [lat, lng] polygon ring
  isSimulated: boolean;
}

export interface MapFacility {
  id: string;
  name: string;
  category: 'hospital' | 'shelter' | 'fire_station' | 'rescue_centre';
  lat: number;
  lng: number;
  capacityLabel: string;
  status: 'operational' | 'strained' | 'offline';
}

export interface RoadSegment {
  id: string;
  disasterId: string;
  name: string;
  status: 'accessible' | 'blocked' | 'partially_flooded';
  coordinates: [number, number][];
  notes: string;
}

export type AgentStatus = 'Waiting' | 'Processing' | 'Completed' | 'Failed';

export type AgentName =
  | 'Image Analysis Agent'
  | 'Damage Assessment Agent'
  | 'Geospatial Analysis Agent'
  | 'Risk Prioritisation Agent'
  | 'Emergency Response Planning Agent'
  | 'Report Generation Agent';

export interface AgentExecutionLog {
  id: string;
  runId: string;
  disasterId: string;
  agentName: AgentName;
  stepOrder: number;
  status: AgentStatus;
  reasoning: string;
  outputSummary: string;
  durationMs: number;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
}

export interface AgentPipelineRun {
  id: string;
  disasterId: string;
  fileId: string;
  triggeredBy: string;
  mode: 'live_ai' | 'demo_simulation';
  status: 'running' | 'completed' | 'failed';
  startedAt: string;
  completedAt?: string;
  steps: AgentExecutionLog[];
}

export type ResourceType =
  | 'ambulance'
  | 'rescue_team'
  | 'fire_vehicle'
  | 'food_supply'
  | 'medical_supply'
  | 'shelter'
  | 'boat';

export interface EmergencyResource {
  id: string;
  name: string;
  type: ResourceType;
  totalUnits: number;
  availableUnits: number;
  lat: number;
  lng: number;
  baseLocation: string;
  status: 'available' | 'deployed' | 'standby';
}

export type PriorityLevel = 'Critical Priority' | 'High Priority' | 'Normal Priority';

export interface ResponseRecommendation {
  id: string;
  disasterId: string;
  priority: PriorityLevel;
  targetArea: string;
  lat: number;
  lng: number;
  recommendedResources: string[];
  nearbyHospital: string;
  accessibleRoute: string;
  routeWaypoints: [number, number][];
  explanation: string;
  approvalStatus: 'pending_human_approval' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedAt?: string;
  isSimulated: boolean;
  createdAt: string;
}

export interface VideoProcessingTask {
  id: string;
  disasterId: string;
  fileId: string;
  fileName: string;
  status: 'processing' | 'completed' | 'failed';
  totalFrames: number;
  processedFrames: number;
  fps: number;
  detectionsCount: number;
  frameDetections: Array<{
    frameIndex: number;
    timestampSec: number;
    detections: ObjectDetection[];
  }>;
  createdAt: string;
}

export interface GroundTruthCheckpoint {
  id: string;
  label: string;
  trueLat: number;
  trueLng: number;
  estimatedLat: number;
  estimatedLng: number;
  errorMeters: number;
  sourceMethod: string;
}

export interface AssessmentReport {
  id: string;
  disasterId: string;
  title: string;
  overview: string;
  aiSummary: string;
  totalDetections: number;
  criticalLocationsCount: number;
  damageSummary: string;
  recommendationsCount: number;
  generatedBy: string;
  isSimulated: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  actorEmail: string;
  actorRole: UserRole | 'system';
  action: string;
  target: string;
  timestamp: string;
}
