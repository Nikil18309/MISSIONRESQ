import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Search, Layers, X } from 'lucide-react';
import type {
  AffectedAreaGeoJSON,
  Disaster,
  EmergencyResource,
  MapFacility,
  ObjectDetection,
  ResponseRecommendation,
  RoadSegment,
} from '../types';

interface InteractiveMapViewProps {
  disasters: Disaster[];
  detections: ObjectDetection[];
  affectedAreas: AffectedAreaGeoJSON[];
  facilities: MapFacility[];
  roadSegments: RoadSegment[];
  resources: EmergencyResource[];
  recommendations: ResponseRecommendation[];
}

interface SelectedFeature {
  title: string;
  category: string;
  details: Array<{ label: string; value: string }>;
}

const DETECTION_COLORS: Record<string, string> = {
  person: '#DC2626',
  vehicle: '#2563EB',
  building: '#D97706',
  road: '#16A34A',
  flooded_region: '#0284C7',
  damaged_infrastructure: '#EA580C',
};

const FACILITY_COLORS: Record<string, string> = {
  hospital: '#DC2626',
  shelter: '#16A34A',
  fire_station: '#EA580C',
  rescue_centre: '#0284C7',
};

export function InteractiveMapView({
  disasters,
  detections,
  affectedAreas,
  facilities,
  roadSegments,
  resources,
  recommendations,
}: InteractiveMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDisasterId, setSelectedDisasterId] = useState<string>('all');
  const [showAffectedAreas, setShowAffectedAreas] = useState(true);
  const [showDetections, setShowDetections] = useState(true);
  const [showFacilities, setShowFacilities] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showResources, setShowResources] = useState(true);
  const [detectionFilter, setDetectionFilter] = useState<string>('all');
  const [selectedFeature, setSelectedFeature] = useState<SelectedFeature | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [13.0905, 80.268],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Affected Areas (Risk Polygons)
    if (showAffectedAreas) {
      affectedAreas
        .filter((a) => selectedDisasterId === 'all' || a.disasterId === selectedDisasterId)
        .forEach((area) => {
          const color =
            area.riskLevel === 'critical'
              ? '#DC2626'
              : area.riskLevel === 'high'
                ? '#EA580C'
                : '#D97706';
          const poly = L.polygon(area.coordinates, {
            color,
            weight: 2,
            fillColor: color,
            fillOpacity: 0.18,
          });
          poly.on('click', () => {
            setSelectedFeature({
              title: area.name,
              category: `Affected Area · ${area.riskLevel.toUpperCase()} Risk`,
              details: [
                { label: 'Area', value: `${area.areaKm2} km2` },
                { label: 'Est. Population', value: area.populationEstimate.toLocaleString() },
                { label: 'Source', value: area.isSimulated ? 'Simulated Demo Zone' : 'Uploaded GeoJSON' },
              ],
            });
          });
          poly.addTo(group);
        });
    }

    // 2. Road Accessibility
    if (showRoads) {
      roadSegments
        .filter((r) => selectedDisasterId === 'all' || r.disasterId === selectedDisasterId)
        .forEach((road) => {
          const isBlocked = road.status === 'blocked';
          const line = L.polyline(road.coordinates, {
            color: isBlocked ? '#DC2626' : '#16A34A',
            weight: 4,
            dashArray: isBlocked ? '8 6' : undefined,
          });
          line.on('click', () => {
            setSelectedFeature({
              title: road.name,
              category: `Road Corridor · ${road.status.toUpperCase()}`,
              details: [
                { label: 'Accessibility', value: road.status },
                { label: 'Notes', value: road.notes },
              ],
            });
          });
          line.addTo(group);
        });
    }

    // 3. Recommended Emergency Routes
    if (showRoutes) {
      recommendations
        .filter((r) => selectedDisasterId === 'all' || r.disasterId === selectedDisasterId)
        .forEach((rec) => {
          if (rec.routeWaypoints && rec.routeWaypoints.length >= 2) {
            const routeLine = L.polyline(rec.routeWaypoints, {
              color: '#1D4ED8',
              weight: 3,
              dashArray: '4 6',
            });
            routeLine.on('click', () => {
              setSelectedFeature({
                title: `Response Route: ${rec.targetArea}`,
                category: rec.priority,
                details: [
                  { label: 'Corridor', value: rec.accessibleRoute },
                  { label: 'Hospital', value: rec.nearbyHospital },
                  { label: 'Approval', value: rec.approvalStatus.replace(/_/g, ' ') },
                ],
              });
            });
            routeLine.addTo(group);
          }
        });
    }

    // 4. Facilities (Hospitals, Shelters, Fire Stations, Rescue Centres)
    if (showFacilities) {
      facilities.forEach((fac) => {
        const color = FACILITY_COLORS[fac.category] || '#1E293B';
        const marker = L.circleMarker([fac.lat, fac.lng], {
          radius: 9,
          color: '#FFFFFF',
          weight: 2,
          fillColor: color,
          fillOpacity: 0.95,
        });
        marker.bindTooltip(`${fac.name} (${fac.category.replace('_', ' ')})`);
        marker.on('click', () => {
          setSelectedFeature({
            title: fac.name,
            category: fac.category.replace('_', ' ').toUpperCase(),
            details: [
              { label: 'Status', value: fac.status },
              { label: 'Capacity', value: fac.capacityLabel },
              { label: 'Coordinates', value: `${fac.lat.toFixed(5)}, ${fac.lng.toFixed(5)}` },
            ],
          });
        });
        marker.addTo(group);
      });
    }

    // 5. Emergency Resources
    if (showResources) {
      resources.forEach((res) => {
        const marker = L.circleMarker([res.lat + 0.0009, res.lng + 0.0009], {
          radius: 6,
          color: '#0F172A',
          weight: 1.5,
          fillColor: '#38BDF8',
          fillOpacity: 0.9,
        });
        marker.bindTooltip(`${res.name}: ${res.availableUnits}/${res.totalUnits} avail`);
        marker.on('click', () => {
          setSelectedFeature({
            title: res.name,
            category: 'Emergency Resource Pool',
            details: [
              { label: 'Available Units', value: `${res.availableUnits} / ${res.totalUnits}` },
              { label: 'Staging Base', value: res.baseLocation },
              { label: 'Coordinates', value: `${res.lat.toFixed(5)}, ${res.lng.toFixed(5)}` },
            ],
          });
        });
        marker.addTo(group);
      });
    }

    // 6. Object Detections
    if (showDetections) {
      detections
        .filter((d) => selectedDisasterId === 'all' || d.disasterId === selectedDisasterId)
        .filter((d) => detectionFilter === 'all' || d.objectClass === detectionFilter)
        .forEach((det) => {
          const color = DETECTION_COLORS[det.objectClass] || '#1D4ED8';
          const marker = L.circleMarker([det.lat, det.lng], {
            radius: 7,
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: color,
            fillOpacity: 0.9,
          });
          marker.bindTooltip(`${det.objectClass}: ${det.label}`);
          marker.on('click', () => {
            setSelectedFeature({
              title: det.label,
              category: `Detected ${det.objectClass.replace('_', ' ')}`,
              details: [
                { label: 'Confidence', value: `${(det.confidence * 100).toFixed(0)}%` },
                { label: 'WGS84', value: `${det.lat.toFixed(5)}, ${det.lng.toFixed(5)}` },
                { label: 'Positional Accuracy', value: `±${det.positionalAccuracyM} m` },
                {
                  label: 'Verification',
                  value:
                    det.verificationStatus === 'field_verified'
                      ? 'Field Verified'
                      : 'AI Estimate',
                },
                {
                  label: 'Provenance',
                  value: det.isSimulated ? 'Simulated Demo' : 'Live AI Prediction',
                },
              ],
            });
          });
          marker.addTo(group);
        });
    }
  }, [
    affectedAreas,
    detections,
    facilities,
    roadSegments,
    resources,
    recommendations,
    selectedDisasterId,
    detectionFilter,
    showAffectedAreas,
    showDetections,
    showFacilities,
    showRoads,
    showRoutes,
    showResources,
  ]);

  function handleSearchFlyTo() {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !mapRef.current) return;

    const matchDet = detections.find((d) => d.label.toLowerCase().includes(q));
    if (matchDet) {
      mapRef.current.flyTo([matchDet.lat, matchDet.lng], 16);
      return;
    }
    const matchFac = facilities.find((f) => f.name.toLowerCase().includes(q));
    if (matchFac) {
      mapRef.current.flyTo([matchFac.lat, matchFac.lng], 16);
      return;
    }
    const matchDis = disasters.find(
      (d) => d.title.toLowerCase().includes(q) || d.region.toLowerCase().includes(q)
    );
    if (matchDis) {
      mapRef.current.flyTo([matchDis.centerLat, matchDis.centerLng], 14);
    }
  }

  function handleFocusDisaster(id: string) {
    setSelectedDisasterId(id);
    if (id !== 'all' && mapRef.current) {
      const dis = disasters.find((d) => d.id === id);
      if (dis) {
        mapRef.current.flyTo([dis.centerLat, dis.centerLng], 14);
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Map Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-slate-300 rounded-md overflow-hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearchFlyTo()}
              placeholder="Search location, hospital, detection..."
              className="px-3 py-1.5 text-xs focus:outline-none w-56"
            />
            <button
              type="button"
              onClick={handleSearchFlyTo}
              aria-label="Search map location"
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>

          <select
            value={selectedDisasterId}
            onChange={(e) => handleFocusDisaster(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="all">All Disasters &amp; History</option>
            {disasters.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.status})
              </option>
            ))}
          </select>

          <select
            value={detectionFilter}
            onChange={(e) => setDetectionFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="all">All Detection Classes</option>
            <option value="person">Detected People</option>
            <option value="vehicle">Detected Vehicles</option>
            <option value="building">Buildings</option>
            <option value="damaged_infrastructure">Damaged Infrastructure</option>
            <option value="flooded_region">Flooded Regions</option>
            <option value="road">Roads</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <span className="inline-flex items-center gap-1 font-medium text-slate-900">
            <Layers className="w-3.5 h-3.5" /> Layers:
          </span>
          {[
            { label: 'Risk Zones', checked: showAffectedAreas, set: setShowAffectedAreas },
            { label: 'Detections', checked: showDetections, set: setShowDetections },
            { label: 'Facilities', checked: showFacilities, set: setShowFacilities },
            { label: 'Roads', checked: showRoads, set: setShowRoads },
            { label: 'Routes', checked: showRoutes, set: setShowRoutes },
            { label: 'Resources', checked: showResources, set: setShowResources },
          ].map((l) => (
            <label key={l.label} className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={l.checked}
                onChange={(e) => l.set(e.target.checked)}
                className="rounded border-slate-300"
              />
              {l.label}
            </label>
          ))}
        </div>
      </div>

      {/* Map + Feature Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${selectedFeature ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-slate-200 rounded-lg overflow-hidden`}>
          <div ref={mapContainerRef} className="w-full h-[540px]" />
          {/* Legend Bar */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> People / Hospital / Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" /> Damaged Infra / Fire Station
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" /> Vehicles / Planned Route
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Shelter / Accessible Road
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" /> Flooded Region / Rescue Base
            </span>
          </div>
        </div>

        {selectedFeature && (
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <p className="text-xs font-semibold text-blue-700">{selectedFeature.category}</p>
                  <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
                    {selectedFeature.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFeature(null)}
                  aria-label="Close feature details"
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                {selectedFeature.details.map((item) => (
                  <div key={item.label}>
                    <dt className="text-slate-500">{item.label}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <p className="text-xs text-slate-500 pt-4 border-t border-slate-100 mt-6">
              Click any polygon, road segment, facility, or detection marker on the map to inspect
              its coordinates and verification provenance.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
