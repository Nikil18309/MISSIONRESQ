import type { CameraIntrinsics, GroundTruthCheckpoint } from '../src/types';

const EARTH_RADIUS_M = 6378137;

/**
 * Computes great-circle distance in meters using the Haversine formula.
 */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export interface GeorefInput {
  uavLat: number;
  uavLng: number;
  intrinsics: CameraIntrinsics;
  /** Normalized image center X (0..1000) */
  normX: number;
  /** Normalized image center Y (0..1000) */
  normY: number;
}

export interface GeorefOutput {
  lat: number;
  lng: number;
  groundOffsetNorthM: number;
  groundOffsetEastM: number;
  estimatedUncertaintyM: number;
  gsdMetersPerPixel: number;
}

/**
 * Projects a normalized bounding-box center (0..1000) onto WGS84 ground coordinates
 * using a pinhole camera collinearity model with yaw/pitch/roll compensation.
 */
export function projectPixelToWgs84(input: GeorefInput): GeorefOutput {
  const { uavLat, uavLng, intrinsics, normX, normY } = input;
  const {
    focalLengthMm,
    sensorWidthMm,
    sensorHeightMm,
    imageWidthPx,
    imageHeightPx,
    yawDeg,
    pitchDeg,
    rollDeg,
    altitudeM,
  } = intrinsics;

  const safeFocal = Math.max(focalLengthMm, 1);
  const safeAlt = Math.max(altitudeM, 10);

  // Normalized sensor offset centered at principal point (-0.5 .. +0.5)
  const u = normX / 1000 - 0.5;
  const v = normY / 1000 - 0.5;

  // Sensor plane coordinates in mm
  const sxMm = u * sensorWidthMm;
  const syMm = v * sensorHeightMm;

  // Angular offsets in camera frame
  const angleX = Math.atan2(sxMm, safeFocal);
  const angleY = Math.atan2(syMm, safeFocal);

  // Pitch angle: 0 deg = nadir straight down, negative/positive = forward oblique tilt
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const rollRad = (rollDeg * Math.PI) / 180;
  const yawRad = (yawDeg * Math.PI) / 180;

  // Ground ray intersection distances in camera forward/right axes (flat-earth local tangent plane)
  const effectivePitch = Math.max(Math.min(pitchRad - angleY, 1.25), -1.25);
  const effectiveRoll = Math.max(Math.min(rollRad + angleX, 1.25), -1.25);

  const localForwardM = safeAlt * Math.tan(effectivePitch);
  const localRightM = (safeAlt / Math.max(Math.cos(effectivePitch), 0.25)) * Math.tan(effectiveRoll);

  // Rotate local camera frame by UAV heading (yaw: 0 = North, 90 = East)
  const groundOffsetNorthM = localForwardM * Math.cos(yawRad) - localRightM * Math.sin(yawRad);
  const groundOffsetEastM = localForwardM * Math.sin(yawRad) + localRightM * Math.cos(yawRad);

  const dLatRad = groundOffsetNorthM / EARTH_RADIUS_M;
  const dLngRad =
    groundOffsetEastM / (EARTH_RADIUS_M * Math.cos((uavLat * Math.PI) / 180));

  const lat = Number((uavLat + (dLatRad * 180) / Math.PI).toFixed(6));
  const lng = Number((uavLng + (dLngRad * 180) / Math.PI).toFixed(6));

  const gsdMetersPerPixel = Number(
    ((sensorWidthMm / safeFocal) * (safeAlt / Math.max(imageWidthPx, 1))).toFixed(4)
  );

  // Conservative positional uncertainty model (GNSS CEP + attitude/elevation propagation)
  const baseGnssCepM = 2.4;
  const attitudeFactor = 0.015 * safeAlt * (1 + Math.abs(Math.tan(pitchRad)));
  const estimatedUncertaintyM = Number(
    Math.min(Math.max(baseGnssCepM + attitudeFactor, 2.5), 25.0).toFixed(2)
  );

  return {
    lat,
    lng,
    groundOffsetNorthM: Number(groundOffsetNorthM.toFixed(2)),
    groundOffsetEastM: Number(groundOffsetEastM.toFixed(2)),
    estimatedUncertaintyM,
    gsdMetersPerPixel,
  };
}

export interface GeorefEvaluationReport {
  checkpoints: GroundTruthCheckpoint[];
  evaluatedCount: number;
  meanPositionalErrorM: number;
  rmseMeters: number;
  maxErrorMeters: number;
  meetsSub10mTarget: boolean;
  evaluationNote: string;
}

export function evaluateGeorefAccuracy(
  pairs: Array<{
    id: string;
    label: string;
    trueLat: number;
    trueLng: number;
    estimatedLat: number;
    estimatedLng: number;
    sourceMethod: string;
  }>
): GeorefEvaluationReport {
  if (pairs.length === 0) {
    return {
      checkpoints: [],
      evaluatedCount: 0,
      meanPositionalErrorM: 0,
      rmseMeters: 0,
      maxErrorMeters: 0,
      meetsSub10mTarget: false,
      evaluationNote:
        'Not evaluated: supply ground-truth reference coordinates to verify positional error.',
    };
  }

  const checkpoints: GroundTruthCheckpoint[] = pairs.map((p) => ({
    ...p,
    errorMeters: Number(haversineMeters(p.trueLat, p.trueLng, p.estimatedLat, p.estimatedLng).toFixed(2)),
  }));

  const sumErr = checkpoints.reduce((acc, c) => acc + c.errorMeters, 0);
  const sumSq = checkpoints.reduce((acc, c) => acc + c.errorMeters ** 2, 0);
  const meanPositionalErrorM = Number((sumErr / checkpoints.length).toFixed(2));
  const rmseMeters = Number(Math.sqrt(sumSq / checkpoints.length).toFixed(2));
  const maxErrorMeters = Number(Math.max(...checkpoints.map((c) => c.errorMeters)).toFixed(2));

  return {
    checkpoints,
    evaluatedCount: checkpoints.length,
    meanPositionalErrorM,
    rmseMeters,
    maxErrorMeters,
    meetsSub10mTarget: meanPositionalErrorM <= 10.0,
    evaluationNote: `Measured across ${checkpoints.length} ground-truth reference checkpoints using Haversine WGS84 geodesic error.`,
  };
}
