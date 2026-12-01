import { useEffect, useState, type FormEvent } from 'react';
import { Compass, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch, downloadAuthenticatedFile } from '../api';
import type { GroundTruthCheckpoint, ObjectDetection } from '../types';

interface GeoreferencingViewProps {
  detections: ObjectDetection[];
}

interface GeorefCalcResult {
  lat: number;
  lng: number;
  groundOffsetNorthM: number;
  groundOffsetEastM: number;
  estimatedUncertaintyM: number;
  gsdMetersPerPixel: number;
}

interface EvalReport {
  checkpoints: GroundTruthCheckpoint[];
  evaluatedCount: number;
  meanPositionalErrorM: number;
  rmseMeters: number;
  maxErrorMeters: number;
  meetsSub10mTarget: boolean;
  evaluationNote: string;
}

export function GeoreferencingView({ detections }: GeoreferencingViewProps) {
  const [uavLat, setUavLat] = useState('13.0842');
  const [uavLng, setUavLng] = useState('80.2741');
  const [altitudeM, setAltitudeM] = useState('120');
  const [focalLengthMm, setFocalLengthMm] = useState('24');
  const [sensorWidthMm, setSensorWidthMm] = useState('23.5');
  const [sensorHeightMm, setSensorHeightMm] = useState('15.6');
  const [yawDeg, setYawDeg] = useState('42');
  const [pitchDeg, setPitchDeg] = useState('28');
  const [rollDeg, setRollDeg] = useState('1.5');
  const [normX, setNormX] = useState('320');
  const [normY, setNormY] = useState('720');

  const [calcResult, setCalcResult] = useState<GeorefCalcResult | null>(null);
  const [evalReport, setEvalReport] = useState<EvalReport | null>(null);

  // Add checkpoint form
  const [cpLabel, setCpLabel] = useState('');
  const [cpTrueLat, setCpTrueLat] = useState('');
  const [cpTrueLng, setCpTrueLng] = useState('');
  const [cpEstLat, setCpEstLat] = useState('');
  const [cpEstLng, setCpEstLng] = useState('');
  const [cpMethod, setCpMethod] = useState('RTK GNSS Ground Survey');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<EvalReport>('/api/georef/evaluate')
      .then(setEvalReport)
      .catch(() => {});
  }, []);

  async function handleCalculate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ georeference: GeorefCalcResult }>('/api/georef/calculate', {
        method: 'POST',
        body: JSON.stringify({
          uavLat: Number(uavLat),
          uavLng: Number(uavLng),
          normX: Number(normX),
          normY: Number(normY),
          intrinsics: {
            focalLengthMm: Number(focalLengthMm),
            sensorWidthMm: Number(sensorWidthMm),
            sensorHeightMm: Number(sensorHeightMm),
            imageWidthPx: 1400,
            imageHeightPx: 1050,
            yawDeg: Number(yawDeg),
            pitchDeg: Number(pitchDeg),
            rollDeg: Number(rollDeg),
            altitudeM: Number(altitudeM),
          },
        }),
      });
      setCalcResult(res.georeference);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Projection failed.');
    }
  }

  async function handleAddCheckpoint(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<EvalReport>('/api/georef/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          label: cpLabel,
          trueLat: Number(cpTrueLat),
          trueLng: Number(cpTrueLng),
          estimatedLat: Number(cpEstLat),
          estimatedLng: Number(cpEstLng),
          sourceMethod: cpMethod,
        }),
      });
      setEvalReport(res);
      setCpLabel('');
      setCpTrueLat('');
      setCpTrueLng('');
      setCpEstLat('');
      setCpEstLng('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate checkpoint.');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pinhole Camera-to-WGS84 Projection Calculator */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-blue-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              UAV GNSS &amp; Camera Intrinsics Georeferencing
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Projects normalized image coordinates (0–1000) to WGS84 latitude/longitude using UAV
            GNSS position, gimbal attitude, focal length, and sensor dimensions.
          </p>

          <form onSubmit={handleCalculate} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="text-xs text-slate-600">
                UAV Lat (deg)
                <input
                  type="number"
                  step="0.00001"
                  value={uavLat}
                  onChange={(e) => setUavLat(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                UAV Lng (deg)
                <input
                  type="number"
                  step="0.00001"
                  value={uavLng}
                  onChange={(e) => setUavLng(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Altitude (m AGL)
                <input
                  type="number"
                  value={altitudeM}
                  onChange={(e) => setAltitudeM(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Focal Length (mm)
                <input
                  type="number"
                  step="0.1"
                  value={focalLengthMm}
                  onChange={(e) => setFocalLengthMm(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Sensor W (mm)
                <input
                  type="number"
                  step="0.1"
                  value={sensorWidthMm}
                  onChange={(e) => setSensorWidthMm(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Sensor H (mm)
                <input
                  type="number"
                  step="0.1"
                  value={sensorHeightMm}
                  onChange={(e) => setSensorHeightMm(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Yaw (deg)
                <input
                  type="number"
                  step="0.1"
                  value={yawDeg}
                  onChange={(e) => setYawDeg(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Pitch (deg)
                <input
                  type="number"
                  step="0.1"
                  value={pitchDeg}
                  onChange={(e) => setPitchDeg(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Roll (deg)
                <input
                  type="number"
                  step="0.1"
                  value={rollDeg}
                  onChange={(e) => setRollDeg(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Pixel X (0–1000)
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={normX}
                  onChange={(e) => setNormX(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="text-xs text-slate-600">
                Pixel Y (0–1000)
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={normY}
                  onChange={(e) => setNormY(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              Compute WGS84 Ground Coordinates
            </button>
          </form>

          {calcResult && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Projected WGS84</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {calcResult.lat.toFixed(6)}, {calcResult.lng.toFixed(6)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Ground Offset (N / E)</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {calcResult.groundOffsetNorthM}m N · {calcResult.groundOffsetEastM}m E
                </p>
              </div>
              <div>
                <p className="text-slate-500">Est. Positional Uncertainty</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  ±{calcResult.estimatedUncertaintyM} m
                </p>
              </div>
              <div>
                <p className="text-slate-500">Ground Sample Distance</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {calcResult.gsdMetersPerPixel} m/px
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Ground-Truth Positional Accuracy Evaluation */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Ground-Truth Positional Accuracy Evaluation
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Target mean positional error: &le; 10.0 m. Verified strictly against ground-truth
                reference coordinates.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadAuthenticatedFile('/api/export/geojson', 'aegisgeo_detections.geojson')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                GeoJSON
              </button>
              <button
                type="button"
                onClick={() => downloadAuthenticatedFile('/api/export/csv', 'aegisgeo_detections.csv')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>

          {evalReport && (
            <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-md">
              <div>
                <p className="text-xs text-slate-500">Mean Error</p>
                <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {evalReport.evaluatedCount > 0 ? `${evalReport.meanPositionalErrorM} m` : 'Unverified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">RMSE</p>
                <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {evalReport.evaluatedCount > 0 ? `${evalReport.rmseMeters} m` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">10m Target Status</p>
                <p
                  className={`inline-flex items-center gap-1 text-xs font-semibold mt-1 ${
                    evalReport.meetsSub10mTarget ? 'text-emerald-700' : 'text-orange-700'
                  }`}
                >
                  {evalReport.meetsSub10mTarget ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  {evalReport.meetsSub10mTarget ? 'Verified <= 10m' : 'Pending Evaluation'}
                </p>
              </div>
              <p className="col-span-3 text-xs text-slate-600">{evalReport.evaluationNote}</p>
            </div>
          )}

          {/* Add Ground Truth Checkpoint */}
          <form onSubmit={handleAddCheckpoint} className="space-y-2.5 pt-2 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-800">Evaluate New Reference Checkpoint</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Checkpoint label (e.g. Bridge Pier A)"
                value={cpLabel}
                onChange={(e) => setCpLabel(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Survey method"
                value={cpMethod}
                onChange={(e) => setCpMethod(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded"
              />
              <input
                type="number"
                step="0.000001"
                required
                placeholder="Ground-truth Lat"
                value={cpTrueLat}
                onChange={(e) => setCpTrueLat(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
              />
              <input
                type="number"
                step="0.000001"
                required
                placeholder="Ground-truth Lng"
                value={cpTrueLng}
                onChange={(e) => setCpTrueLng(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
              />
              <input
                type="number"
                step="0.000001"
                required
                placeholder="Estimated Lat"
                value={cpEstLat}
                onChange={(e) => setCpEstLat(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
              />
              <input
                type="number"
                step="0.000001"
                required
                placeholder="Estimated Lng"
                value={cpEstLng}
                onChange={(e) => setCpEstLng(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded cursor-pointer"
            >
              Measure Haversine Error
            </button>
          </form>

          {evalReport && evalReport.checkpoints.length > 0 && (
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Checkpoint</th>
                    <th className="py-2 px-3">Method</th>
                    <th className="py-2 px-3 text-right">Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evalReport.checkpoints.map((cp) => (
                    <tr key={cp.id}>
                      <td className="py-2 px-3 font-medium text-slate-900">{cp.label}</td>
                      <td className="py-2 px-3 text-slate-600">{cp.sourceMethod}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {cp.errorMeters} m
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Georeferenced Detections Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Georeferenced Object Coordinates ({detections.length})
          </h3>
          <span className="text-xs text-slate-500">WGS84 · EPSG:4326</span>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Object</th>
                <th className="py-2.5 px-4">Class</th>
                <th className="py-2.5 px-4">Latitude</th>
                <th className="py-2.5 px-4">Longitude</th>
                <th className="py-2.5 px-4 text-right">Est. Uncertainty</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {detections.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="py-2 px-4 font-medium text-slate-900">{d.label}</td>
                  <td className="py-2 px-4 text-slate-600">{d.objectClass}</td>
                  <td className="py-2 px-4 font-mono tabular-nums">{d.lat.toFixed(6)}</td>
                  <td className="py-2 px-4 font-mono tabular-nums">{d.lng.toFixed(6)}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">
                    ±{d.positionalAccuracyM} m
                  </td>
                  <td className="py-2 px-4 font-mono text-slate-500">{d.createdAt.slice(0, 19)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
