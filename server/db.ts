import fs from 'fs';
import path from 'path';
import type { StoredUser } from './auth';
import type {
  ActivityLog,
  AffectedAreaGeoJSON,
  AgentPipelineRun,
  AssessmentReport,
  DamageAssessment,
  Disaster,
  EmergencyResource,
  GroundTruthCheckpoint,
  MapFacility,
  ObjectDetection,
  ResponseRecommendation,
  RoadSegment,
  UploadedFileRecord,
  VideoProcessingTask,
} from '../src/types';

export interface DatabaseSchema {
  users: StoredUser[];
  disasters: Disaster[];
  uploadedFiles: UploadedFileRecord[];
  objectDetections: ObjectDetection[];
  damageAssessments: DamageAssessment[];
  affectedAreas: AffectedAreaGeoJSON[];
  facilities: MapFacility[];
  roadSegments: RoadSegment[];
  agentRuns: AgentPipelineRun[];
  emergencyResources: EmergencyResource[];
  recommendations: ResponseRecommendation[];
  videoTasks: VideoProcessingTask[];
  groundTruthCheckpoints: GroundTruthCheckpoint[];
  reports: AssessmentReport[];
  activityLogs: ActivityLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');

function createInitialSeed(): DatabaseSchema {
  const now = '2026-11-30T14:20:00.000Z';

  const disasters: Disaster[] = [
    {
      id: 'dis-flood-01',
      title: 'Port Maritima Cyclone Surge & River Flood',
      type: 'flood',
      severity: 'critical',
      status: 'active',
      region: 'Maritima Delta — Sector 4',
      centerLat: 13.0827,
      centerLng: 80.2707,
      affectedPopulationEstimate: 18400,
      affectedAreaKm2: 14.8,
      occurredAt: '2026-11-30T08:15:00.000Z',
      createdBy: 'demo-command@aegisgeo.local',
      isSimulated: true,
    },
    {
      id: 'dis-quake-02',
      title: 'North Corridor Seismic Overpass Rupture',
      type: 'earthquake',
      severity: 'severe',
      status: 'active',
      region: 'North Industrial Basin',
      centerLat: 13.1065,
      centerLng: 80.2495,
      affectedPopulationEstimate: 6200,
      affectedAreaKm2: 5.4,
      occurredAt: '2026-11-30T11:40:00.000Z',
      createdBy: 'demo-command@aegisgeo.local',
      isSimulated: true,
    },
  ];

  const uploadedFiles: UploadedFileRecord[] = [
    {
      id: 'file-sat-before-01',
      disasterId: 'dis-flood-01',
      filename: 'sample_sat_before_1796104788820.jpg',
      originalName: 'sentinel2_maritima_pre_event_20261124.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1842310,
      category: 'before_image',
      captureTime: '2026-11-24T10:15:00.000Z',
      locationLabel: 'Maritima Harbour & Canal District',
      lat: 13.0827,
      lng: 80.2707,
      cameraIntrinsics: {
        focalLengthMm: 88,
        sensorWidthMm: 36,
        sensorHeightMm: 27,
        imageWidthPx: 1400,
        imageHeightPx: 1050,
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        altitudeM: 550,
      },
      url: '/src/assets/images/sample_sat_before_1796104788820.jpg',
      isSimulated: true,
      uploadedBy: 'demo-command@aegisgeo.local',
      createdAt: now,
    },
    {
      id: 'file-sat-after-01',
      disasterId: 'dis-flood-01',
      filename: 'sample_sat_after_1796104789131.jpg',
      originalName: 'sentinel2_maritima_post_surge_20261130.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1968440,
      category: 'after_image',
      captureTime: '2026-11-30T09:05:00.000Z',
      locationLabel: 'Maritima Harbour & Canal District',
      lat: 13.0827,
      lng: 80.2707,
      cameraIntrinsics: {
        focalLengthMm: 88,
        sensorWidthMm: 36,
        sensorHeightMm: 27,
        imageWidthPx: 1400,
        imageHeightPx: 1050,
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        altitudeM: 550,
      },
      url: '/src/assets/images/sample_sat_after_1796104789131.jpg',
      isSimulated: true,
      uploadedBy: 'demo-command@aegisgeo.local',
      createdAt: now,
    },
    {
      id: 'file-uav-flood-01',
      disasterId: 'dis-flood-01',
      filename: 'sample_uav_flood_1796104789216.jpg',
      originalName: 'aura7_uav_overpass_sortie_04.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1524120,
      category: 'uav_image',
      captureTime: '2026-11-30T10:32:00.000Z',
      locationLabel: 'East Bridge Ramp & Riverside Apartments',
      lat: 13.0842,
      lng: 80.2741,
      cameraIntrinsics: {
        focalLengthMm: 24,
        sensorWidthMm: 23.5,
        sensorHeightMm: 15.6,
        imageWidthPx: 1400,
        imageHeightPx: 1050,
        yawDeg: 42,
        pitchDeg: 28,
        rollDeg: 1.5,
        altitudeM: 120,
      },
      url: '/src/assets/images/sample_uav_flood_1796104789216.jpg',
      isSimulated: true,
      uploadedBy: 'demo-command@aegisgeo.local',
      createdAt: now,
    },
    {
      id: 'file-uav-quake-02',
      disasterId: 'dis-quake-02',
      filename: 'sample_uav_quake_1796104790794.jpg',
      originalName: 'aura7_uav_north_viaduct_02.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1648900,
      category: 'uav_image',
      captureTime: '2026-11-30T12:10:00.000Z',
      locationLabel: 'North Corridor Viaduct Span B',
      lat: 13.1065,
      lng: 80.2495,
      cameraIntrinsics: {
        focalLengthMm: 24,
        sensorWidthMm: 23.5,
        sensorHeightMm: 15.6,
        imageWidthPx: 1400,
        imageHeightPx: 1050,
        yawDeg: 115,
        pitchDeg: 24,
        rollDeg: -0.8,
        altitudeM: 110,
      },
      url: '/src/assets/images/sample_uav_quake_1796104790794.jpg',
      isSimulated: true,
      uploadedBy: 'demo-command@aegisgeo.local',
      createdAt: now,
    },
  ];

  const objectDetections: ObjectDetection[] = [
    {
      id: 'det-01',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      objectClass: 'person',
      label: 'Stranded Civilians / Rescue Crew on Inflatable Boat',
      confidence: 0.94,
      bbox: [670, 270, 775, 372],
      timestampSec: null,
      lat: 13.0846,
      lng: 80.2738,
      positionalAccuracyM: 4.8,
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-02',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      objectClass: 'vehicle',
      label: 'Stranded Vehicles on Elevated Overpass',
      confidence: 0.92,
      bbox: [410, 540, 565, 750],
      timestampSec: null,
      lat: 13.0849,
      lng: 80.2747,
      positionalAccuracyM: 5.1,
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-03',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      objectClass: 'building',
      label: 'Flood-Surrounded Multi-Unit Residential Complex',
      confidence: 0.95,
      bbox: [320, 40, 620, 405],
      timestampSec: null,
      lat: 13.0839,
      lng: 80.2729,
      positionalAccuracyM: 4.4,
      verificationStatus: 'field_verified',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-04',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      objectClass: 'flooded_region',
      label: 'Inundated Arterial Approach & Residential Block',
      confidence: 0.97,
      bbox: [580, 15, 975, 580],
      timestampSec: null,
      lat: 13.0834,
      lng: 80.2735,
      positionalAccuracyM: 6.2,
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-05',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      objectClass: 'damaged_infrastructure',
      label: 'Storm-Damaged Roof Structures with Tarps',
      confidence: 0.89,
      bbox: [715, 395, 980, 865],
      timestampSec: null,
      lat: 13.0831,
      lng: 80.2752,
      positionalAccuracyM: 5.7,
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-06',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      objectClass: 'road',
      label: 'Passable Elevated Highway Deck',
      confidence: 0.91,
      bbox: [175, 10, 505, 890],
      timestampSec: null,
      lat: 13.0853,
      lng: 80.2744,
      positionalAccuracyM: 4.9,
      verificationStatus: 'field_verified',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-07',
      disasterId: 'dis-quake-02',
      fileId: 'file-uav-quake-02',
      objectClass: 'damaged_infrastructure',
      label: 'Sheared Concrete Highway Overpass Deck',
      confidence: 0.96,
      bbox: [365, 290, 910, 740],
      timestampSec: null,
      lat: 13.1066,
      lng: 80.2498,
      positionalAccuracyM: 4.2,
      verificationStatus: 'field_verified',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-08',
      disasterId: 'dis-quake-02',
      fileId: 'file-uav-quake-02',
      objectClass: 'building',
      label: 'Partial Pancake Collapse — 5-Story Commercial Block',
      confidence: 0.95,
      bbox: [225, 135, 650, 530],
      timestampSec: null,
      lat: 13.1069,
      lng: 80.2489,
      positionalAccuracyM: 3.9,
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-09',
      disasterId: 'dis-quake-02',
      fileId: 'file-uav-quake-02',
      objectClass: 'vehicle',
      label: 'Deployed Fire & Rescue Engines on East Service Road',
      confidence: 0.93,
      bbox: [545, 745, 895, 920],
      timestampSec: null,
      lat: 13.1061,
      lng: 80.2506,
      positionalAccuracyM: 4.5,
      verificationStatus: 'field_verified',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'det-10',
      disasterId: 'dis-quake-02',
      fileId: 'file-uav-quake-02',
      objectClass: 'person',
      label: 'First Responders Staging at Debris Perimeter',
      confidence: 0.88,
      bbox: [640, 105, 745, 225],
      timestampSec: null,
      lat: 13.1064,
      lng: 80.2485,
      positionalAccuracyM: 5.3,
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
  ];

  const damageAssessments: DamageAssessment[] = [
    {
      id: 'dmg-01',
      disasterId: 'dis-flood-01',
      beforeFileId: 'file-sat-before-01',
      afterFileId: 'file-sat-after-01',
      targetCategory: 'flood_building',
      classification: 'Severe damage',
      affectedAreaKm2: 6.4,
      damagePercent: 68,
      confidence: 0.91,
      summary:
        'Post-surge satellite comparison indicates widespread first-floor inundation across 420+ residential and commercial footprints adjacent to the southern canal bend.',
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'dmg-02',
      disasterId: 'dis-flood-01',
      beforeFileId: 'file-sat-before-01',
      afterFileId: 'file-sat-after-01',
      targetCategory: 'flood_road',
      classification: 'Critical damage',
      affectedAreaKm2: 3.9,
      damagePercent: 74,
      confidence: 0.93,
      summary:
        'Surface arterial roads along the lower basin are submerged under 0.9m–1.8m turbid floodwater, isolating 3 neighborhoods from ground ambulance access.',
      verificationStatus: 'field_verified',
      fieldNotes: 'Confirmed impassable by Marine Patrol Unit 2 at 11:10 UTC.',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'dmg-03',
      disasterId: 'dis-quake-02',
      beforeFileId: null,
      afterFileId: 'file-uav-quake-02',
      targetCategory: 'infrastructure',
      classification: 'Critical damage',
      affectedAreaKm2: 1.2,
      damagePercent: 82,
      confidence: 0.95,
      summary:
        'Multiple transverse shear fractures and pier spalling detected on the North Corridor elevated viaduct; structural load capacity compromised.',
      verificationStatus: 'field_verified',
      fieldNotes: 'Structural engineer confirmed full bridge closure.',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'dmg-04',
      disasterId: 'dis-quake-02',
      beforeFileId: null,
      afterFileId: 'file-uav-quake-02',
      targetCategory: 'building',
      classification: 'Severe damage',
      affectedAreaKm2: 0.85,
      damagePercent: 61,
      confidence: 0.9,
      summary:
        'Corner bay collapse on 5-story reinforced concrete structure with heavy debris obstruction across westbound frontage lane.',
      verificationStatus: 'ai_estimate',
      isSimulated: true,
      createdAt: now,
    },
  ];

  const affectedAreas: AffectedAreaGeoJSON[] = [
    {
      id: 'area-01',
      disasterId: 'dis-flood-01',
      name: 'Canal Bend High-Inundation Zone',
      riskLevel: 'critical',
      areaKm2: 5.2,
      populationEstimate: 9400,
      coordinates: [
        [13.078, 80.264],
        [13.087, 80.265],
        [13.088, 80.277],
        [13.079, 80.278],
      ],
      isSimulated: true,
    },
    {
      id: 'area-02',
      disasterId: 'dis-flood-01',
      name: 'Harbour Logistics Surge Perimeter',
      riskLevel: 'high',
      areaKm2: 4.1,
      populationEstimate: 5200,
      coordinates: [
        [13.074, 80.278],
        [13.084, 80.278],
        [13.085, 80.289],
        [13.075, 80.288],
      ],
      isSimulated: true,
    },
    {
      id: 'area-03',
      disasterId: 'dis-quake-02',
      name: 'North Viaduct Exclusion Perimeter',
      riskLevel: 'critical',
      areaKm2: 2.3,
      populationEstimate: 3900,
      coordinates: [
        [13.103, 80.244],
        [13.111, 80.245],
        [13.110, 80.255],
        [13.102, 80.254],
      ],
      isSimulated: true,
    },
  ];

  const facilities: MapFacility[] = [
    {
      id: 'fac-hosp-01',
      name: 'St. Jude Regional Trauma Centre',
      category: 'hospital',
      lat: 13.0915,
      lng: 80.2625,
      capacityLabel: '42 ICU beds available',
      status: 'operational',
    },
    {
      id: 'fac-hosp-02',
      name: 'Harbourfront Emergency Clinic',
      category: 'hospital',
      lat: 13.0725,
      lng: 80.281,
      capacityLabel: 'Backup generator active',
      status: 'strained',
    },
    {
      id: 'fac-shel-01',
      name: 'Civic Indoor Stadium Relief Shelter',
      category: 'shelter',
      lat: 13.0955,
      lng: 80.2765,
      capacityLabel: '1,240 / 1,800 evacuees',
      status: 'operational',
    },
    {
      id: 'fac-fire-01',
      name: 'Central Fire & Hazmat Station 04',
      category: 'fire_station',
      lat: 13.0985,
      lng: 80.256,
      capacityLabel: '4 pumpers · 2 ladder units',
      status: 'operational',
    },
    {
      id: 'fac-resc-01',
      name: 'Coastline Swiftwater Rescue Base',
      category: 'rescue_centre',
      lat: 13.0805,
      lng: 80.2845,
      capacityLabel: '6 inflatable boats · 18 divers',
      status: 'operational',
    },
  ];

  const roadSegments: RoadSegment[] = [
    {
      id: 'road-01',
      disasterId: 'dis-flood-01',
      name: 'Canal Boulevard South',
      status: 'blocked',
      coordinates: [
        [13.079, 80.266],
        [13.0825, 80.271],
        [13.084, 80.276],
      ],
      notes: 'Submerged under 1.4m floodwater — boat access only.',
    },
    {
      id: 'road-02',
      disasterId: 'dis-flood-01',
      name: 'Northern Ring Bypass (Elevated)',
      status: 'accessible',
      coordinates: [
        [13.095, 80.258],
        [13.094, 80.271],
        [13.091, 80.283],
      ],
      notes: 'Clear for heavy ambulances and supply convoys.',
    },
    {
      id: 'road-03',
      disasterId: 'dis-quake-02',
      name: 'North Corridor Elevated Viaduct',
      status: 'blocked',
      coordinates: [
        [13.104, 80.246],
        [13.1066, 80.2498],
        [13.1095, 80.253],
      ],
      notes: 'Deck slab fracture — structural collapse hazard.',
    },
    {
      id: 'road-04',
      disasterId: 'dis-quake-02',
      name: 'East Service Arterial',
      status: 'accessible',
      coordinates: [
        [13.101, 80.252],
        [13.1061, 80.2506],
        [13.111, 80.2515],
      ],
      notes: 'Verified open for fire apparatus staging.',
    },
  ];

  const emergencyResources: EmergencyResource[] = [
    {
      id: 'res-01',
      name: 'ALS Trauma Ambulances',
      type: 'ambulance',
      totalUnits: 18,
      availableUnits: 11,
      lat: 13.0915,
      lng: 80.2625,
      baseLocation: 'St. Jude Regional Trauma Centre',
      status: 'available',
    },
    {
      id: 'res-02',
      name: 'Urban Search & Rescue (USAR) Squads',
      type: 'rescue_team',
      totalUnits: 8,
      availableUnits: 4,
      lat: 13.0985,
      lng: 80.256,
      baseLocation: 'Central Fire Station 04',
      status: 'available',
    },
    {
      id: 'res-03',
      name: 'Heavy Fire & Extrication Engines',
      type: 'fire_vehicle',
      totalUnits: 10,
      availableUnits: 6,
      lat: 13.0985,
      lng: 80.256,
      baseLocation: 'Central Fire Station 04',
      status: 'available',
    },
    {
      id: 'res-04',
      name: 'Swiftwater Rescue Inflatable Boats',
      type: 'boat',
      totalUnits: 12,
      availableUnits: 7,
      lat: 13.0805,
      lng: 80.2845,
      baseLocation: 'Coastline Swiftwater Rescue Base',
      status: 'available',
    },
    {
      id: 'res-05',
      name: 'Emergency Medical & Trauma Kits (500-pack)',
      type: 'medical_supply',
      totalUnits: 24,
      availableUnits: 16,
      lat: 13.0955,
      lng: 80.2765,
      baseLocation: 'Civic Stadium Logistics Hub',
      status: 'available',
    },
    {
      id: 'res-06',
      name: 'High-Calorie Ration & Potable Water Pallets',
      type: 'food_supply',
      totalUnits: 40,
      availableUnits: 29,
      lat: 13.0955,
      lng: 80.2765,
      baseLocation: 'Civic Stadium Logistics Hub',
      status: 'available',
    },
    {
      id: 'res-07',
      name: 'Modular Emergency Shelter Tents (20-person)',
      type: 'shelter',
      totalUnits: 35,
      availableUnits: 21,
      lat: 13.0955,
      lng: 80.2765,
      baseLocation: 'Civic Indoor Stadium',
      status: 'available',
    },
  ];

  const recommendations: ResponseRecommendation[] = [
    {
      id: 'rec-01',
      disasterId: 'dis-flood-01',
      priority: 'Critical Priority',
      targetArea: 'East Bridge Ramp & Riverside Apartments',
      lat: 13.0842,
      lng: 80.2741,
      recommendedResources: [
        '3x Swiftwater Rescue Boats',
        '2x ALS Ambulances (staged at Northern Ring Bypass)',
        '4x Emergency Medical Kits',
      ],
      nearbyHospital: 'St. Jude Regional Trauma Centre (1.4 km NW)',
      accessibleRoute: 'Northern Ring Bypass -> East Ramp Crest (avoiding submerged Canal Blvd)',
      routeWaypoints: [
        [13.0915, 80.2625],
        [13.094, 80.271],
        [13.0853, 80.2744],
        [13.0842, 80.2741],
      ],
      explanation:
        'UAV Sortie 04 detected stranded civilians, flooded ground-floor apartments, and vehicles isolated on the elevated highway deck with surface arterials impassable.',
      approvalStatus: 'pending_human_approval',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'rec-02',
      disasterId: 'dis-quake-02',
      priority: 'Critical Priority',
      targetArea: 'North Corridor Commercial Block & Viaduct Span B',
      lat: 13.1066,
      lng: 80.2494,
      recommendedResources: [
        '2x USAR Structural Collapse Squads',
        '2x Heavy Extrication Fire Engines',
        '3x ALS Trauma Ambulances',
      ],
      nearbyHospital: 'St. Jude Regional Trauma Centre (2.1 km SE)',
      accessibleRoute: 'East Service Arterial (verified clear; viaduct deck closed)',
      routeWaypoints: [
        [13.0985, 80.256],
        [13.101, 80.252],
        [13.1061, 80.2506],
        [13.1066, 80.2494],
      ],
      explanation:
        'Severe structural collapse detected in 5-story concrete building adjacent to fractured overpass. Immediate K9/acoustic search and structural shoring advised.',
      approvalStatus: 'pending_human_approval',
      isSimulated: true,
      createdAt: now,
    },
    {
      id: 'rec-03',
      disasterId: 'dis-flood-01',
      priority: 'High Priority',
      targetArea: 'Harbourfront Clinic Surge Perimeter',
      lat: 13.0735,
      lng: 80.281,
      recommendedResources: [
        '6x Potable Water & Ration Pallets',
        '2x Medical Supply Packs',
      ],
      nearbyHospital: 'Harbourfront Emergency Clinic (On-site)',
      accessibleRoute: 'Coastal High-Ground Causeway East',
      routeWaypoints: [
        [13.0955, 80.2765],
        [13.091, 80.283],
        [13.0805, 80.2845],
        [13.0735, 80.281],
      ],
      explanation:
        'Clinic operating on backup power with elevated patient inflow from southern port blocks; resupply recommended before high tide.',
      approvalStatus: 'approved',
      approvedBy: 'Command Duty Officer (Demo)',
      approvedAt: now,
      isSimulated: true,
      createdAt: now,
    },
  ];

  const agentRuns: AgentPipelineRun[] = [
    {
      id: 'run-demo-01',
      disasterId: 'dis-flood-01',
      fileId: 'file-uav-flood-01',
      triggeredBy: 'demo-command@aegisgeo.local',
      mode: 'demo_simulation',
      status: 'completed',
      startedAt: '2026-11-30T14:18:00.000Z',
      completedAt: '2026-11-30T14:18:11.000Z',
      steps: [
        {
          id: 'step-1',
          runId: 'run-demo-01',
          disasterId: 'dis-flood-01',
          agentName: 'Image Analysis Agent',
          stepOrder: 1,
          status: 'Completed',
          reasoning:
            'Scanned UAV Sortie 04 (1400x1050) for survivors, stranded vehicles, structural footprints, and inundated road corridors.',
          outputSummary: '6 object regions detected (avg confidence 93.0%).',
          durationMs: 1840,
          startedAt: '2026-11-30T14:18:00.000Z',
          completedAt: '2026-11-30T14:18:02.000Z',
        },
        {
          id: 'step-2',
          runId: 'run-demo-01',
          disasterId: 'dis-flood-01',
          agentName: 'Damage Assessment Agent',
          stepOrder: 2,
          status: 'Completed',
          reasoning:
            'Compared pre-event Sentinel-2 reference against post-surge imagery across Canal Bend & East Ramp.',
          outputSummary: 'Classified Sector 4 roads as Critical damage (74%) and residential blocks as Severe damage (68%).',
          durationMs: 2150,
          startedAt: '2026-11-30T14:18:02.000Z',
          completedAt: '2026-11-30T14:18:04.000Z',
        },
        {
          id: 'step-3',
          runId: 'run-demo-01',
          disasterId: 'dis-flood-01',
          agentName: 'Geospatial Analysis Agent',
          stepOrder: 3,
          status: 'Completed',
          reasoning:
            'Projected bounding-box centroids via UAV GNSS (13.0842, 80.2741 @ 120m AGL, 28 deg pitch) to WGS84 coordinates and checked road passability.',
          outputSummary: '6 WGS84 coordinates mapped; Northern Ring Bypass confirmed accessible; St. Jude Trauma Centre 1.4 km NW.',
          durationMs: 1420,
          startedAt: '2026-11-30T14:18:04.000Z',
          completedAt: '2026-11-30T14:18:06.000Z',
        },
        {
          id: 'step-4',
          runId: 'run-demo-01',
          disasterId: 'dis-flood-01',
          agentName: 'Risk Prioritisation Agent',
          stepOrder: 4,
          status: 'Completed',
          reasoning:
            'Weighted human presence (boat & overpass), surface isolation, and critical road inundation.',
          outputSummary: 'Assigned Critical Priority to East Bridge Ramp & Riverside Apartments.',
          durationMs: 1510,
          startedAt: '2026-11-30T14:18:06.000Z',
          completedAt: '2026-11-30T14:18:07.000Z',
        },
        {
          id: 'step-5',
          runId: 'run-demo-01',
          disasterId: 'dis-flood-01',
          agentName: 'Emergency Response Planning Agent',
          stepOrder: 5,
          status: 'Completed',
          reasoning:
            'Matched Swiftwater Rescue Base (7 boats available) and St. Jude Trauma ambulances with elevated Northern Ring Bypass routing.',
          outputSummary: 'Generated 2 deployment packages queued for human command approval.',
          durationMs: 1790,
          startedAt: '2026-11-30T14:18:07.000Z',
          completedAt: '2026-11-30T14:18:09.000Z',
        },
        {
          id: 'step-6',
          runId: 'run-demo-01',
          disasterId: 'dis-flood-01',
          agentName: 'Report Generation Agent',
          stepOrder: 6,
          status: 'Completed',
          reasoning:
            'Compiled multi-agent outputs, georeferenced feature table, and decision-support caveats into executive brief.',
          outputSummary: 'Report RPT-MARITIMA-01 ready for PDF, CSV, and GeoJSON export.',
          durationMs: 1620,
          startedAt: '2026-11-30T14:18:09.000Z',
          completedAt: '2026-11-30T14:18:11.000Z',
        },
      ],
    },
  ];

  const groundTruthCheckpoints: GroundTruthCheckpoint[] = [
    {
      id: 'gcp-01',
      label: 'East Overpass Pier North',
      trueLat: 13.08492,
      trueLng: 80.27471,
      estimatedLat: 13.0849,
      estimatedLng: 80.2747,
      errorMeters: 2.47,
      sourceMethod: 'RTK GNSS Ground Survey',
    },
    {
      id: 'gcp-02',
      label: 'Riverside Apartment Corner NE',
      trueLat: 13.08394,
      trueLng: 80.27286,
      estimatedLat: 13.0839,
      estimatedLng: 80.2729,
      errorMeters: 6.21,
      sourceMethod: 'Municipal Cadastral Marker',
    },
    {
      id: 'gcp-03',
      label: 'North Viaduct Expansion Joint B',
      trueLat: 13.10663,
      trueLng: 80.24984,
      estimatedLat: 13.1066,
      estimatedLng: 80.2498,
      errorMeters: 5.47,
      sourceMethod: 'Highway GIS Benchmark',
    },
    {
      id: 'gcp-04',
      label: 'Canal Floodgate Control House',
      trueLat: 13.08305,
      trueLng: 80.27526,
      estimatedLat: 13.0831,
      estimatedLng: 80.2752,
      errorMeters: 8.56,
      sourceMethod: 'RTK GNSS Ground Survey',
    },
  ];

  const reports: AssessmentReport[] = [
    {
      id: 'rep-01',
      disasterId: 'dis-flood-01',
      title: 'Port Maritima Cyclone Surge — Initial Multi-Agent Assessment',
      overview:
        'Simulated demonstration briefing covering 14.8 km2 of coastal delta inundation across Sector 4 with ~18,400 residents in affected zones.',
      aiSummary:
        'Combined Sentinel-2 pre/post imagery and UAV Sortie 04 identify severe residential flooding (68%) and critical arterial blockage (74%). Swiftwater boat dispatch via Northern Ring Bypass is recommended pending human commander sign-off.',
      totalDetections: 6,
      criticalLocationsCount: 2,
      damageSummary: 'Severe building inundation (68%) · Critical road blockage (74%)',
      recommendationsCount: 2,
      generatedBy: 'Report Generation Agent (Demo)',
      isSimulated: true,
      createdAt: now,
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'act-01',
      actorEmail: 'demo-command@aegisgeo.local',
      actorRole: 'officer',
      action: 'INITIALIZED_DEMO_DATASET',
      target: 'Port Maritima Cyclone Surge & North Corridor Quake',
      timestamp: now,
    },
  ];

  return {
    users: [],
    disasters,
    uploadedFiles,
    objectDetections,
    damageAssessments,
    affectedAreas,
    facilities,
    roadSegments,
    agentRuns,
    emergencyResources,
    recommendations,
    videoTasks: [],
    groundTruthCheckpoints,
    reports,
    activityLogs,
  };
}

class DatabaseStore {
  private state: DatabaseSchema;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      try {
        const raw = fs.readFileSync(DB_PATH, 'utf8');
        this.state = JSON.parse(raw) as DatabaseSchema;
      } catch {
        this.state = createInitialSeed();
        this.save();
      }
    } else {
      this.state = createInitialSeed();
      this.save();
    }
  }

  get data(): DatabaseSchema {
    return this.state;
  }

  save(): void {
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  }

  logActivity(
    actorEmail: string,
    actorRole: ActivityLog['actorRole'],
    action: string,
    target: string
  ): void {
    this.state.activityLogs.unshift({
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorEmail,
      actorRole,
      action,
      target,
      timestamp: new Date().toISOString(),
    });
    if (this.state.activityLogs.length > 200) {
      this.state.activityLogs = this.state.activityLogs.slice(0, 200);
    }
    this.save();
  }

  resetDemoData(): void {
    const existingUsers = this.state.users;
    this.state = createInitialSeed();
    this.state.users = existingUsers;
    this.save();
  }
}

export const db = new DatabaseStore();
