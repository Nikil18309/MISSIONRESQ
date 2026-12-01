import { useState, type ChangeEvent, type FormEvent } from 'react';
import { UploadCloud, FileVideo, Image as ImageIcon, FileJson, Plus, Play } from 'lucide-react';
import { apiFetch, getAuthToken } from '../api';
import type {
  Disaster,
  DisasterSeverity,
  DisasterType,
  UploadCategory,
  UploadedFileRecord,
} from '../types';

interface DataUploadViewProps {
  disasters: Disaster[];
  uploadedFiles: UploadedFileRecord[];
  onRefresh: () => Promise<void>;
  onStartAgentAnalysis: (file: UploadedFileRecord) => void;
}

const ACCEPTED_EXT = '.jpg,.jpeg,.png,.mp4,.mov,.geojson,.json,.csv,.tif,.tiff';

export function DataUploadView({
  disasters,
  uploadedFiles,
  onRefresh,
  onStartAgentAnalysis,
}: DataUploadViewProps) {
  const [selectedDisasterId, setSelectedDisasterId] = useState(disasters[0]?.id || '');
  const [category, setCategory] = useState<UploadCategory>('uav_image');
  const [captureTime, setCaptureTime] = useState(new Date().toISOString().slice(0, 16));
  const [locationLabel, setLocationLabel] = useState('Coastal Sector 4 — East Overpass');
  const [lat, setLat] = useState('13.0842');
  const [lng, setLng] = useState('80.2741');
  const [altitudeM, setAltitudeM] = useState('120');
  const [focalLengthMm, setFocalLengthMm] = useState('24');
  const [pitchDeg, setPitchDeg] = useState('25');
  const [yawDeg, setYawDeg] = useState('40');

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Array<{ name: string; url: string; kind: 'image' | 'video' | 'other' }>>([]);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create new disaster modal/inline
  const [showNewDisaster, setShowNewDisaster] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<DisasterType>('flood');
  const [newSeverity, setNewSeverity] = useState<DisasterSeverity>('severe');
  const [newRegion, setNewRegion] = useState('');

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const fileList = Array.from(e.target.files ?? []);
    setError(null);
    setSuccessMsg(null);

    const validExtensions = ['.jpg', '.jpeg', '.png', '.mp4', '.mov', '.geojson', '.json', '.csv', '.tif', '.tiff'];
    for (const file of fileList) {
      const lower = file.name.toLowerCase();
      if (!validExtensions.some((ext) => lower.endsWith(ext))) {
        setError(`Unsupported file "${file.name}". Supported formats: JPG, PNG, MP4, MOV, GeoJSON, CSV, TIFF.`);
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        setError(`File "${file.name}" exceeds the 50 MB upload cap.`);
        return;
      }
    }

    setSelectedFiles(fileList);
    const nextPreviews = fileList.map((file) => {
      const isImg = file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.tif') && !file.name.toLowerCase().endsWith('.tiff');
      const isVid = file.type.startsWith('video/') || file.name.toLowerCase().endsWith('.mov');
      return {
        name: file.name,
        url: isImg || isVid ? URL.createObjectURL(file) : '',
        kind: (isImg ? 'image' : isVid ? 'video' : 'other') as 'image' | 'video' | 'other',
      };
    });
    setPreviews(nextPreviews);
  }

  async function handleCreateDisaster(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ disaster: Disaster }>('/api/disasters', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          type: newType,
          severity: newSeverity,
          region: newRegion,
          centerLat: Number(lat),
          centerLng: Number(lng),
        }),
      });
      await onRefresh();
      setSelectedDisasterId(res.disaster.id);
      setShowNewDisaster(false);
      setNewTitle('');
      setNewRegion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create disaster event.');
    }
  }

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setError('Select one or more satellite, UAV, or geospatial files first.');
      return;
    }

    setError(null);
    setSuccessMsg(null);
    setUploading(true);
    setProgress(10);

    const formData = new FormData();
    formData.append('disasterId', selectedDisasterId || disasters[0]?.id || 'dis-flood-01');
    formData.append('category', category);
    formData.append('captureTime', new Date(captureTime).toISOString());
    formData.append('locationLabel', locationLabel);
    formData.append('lat', lat);
    formData.append('lng', lng);
    formData.append('altitudeM', altitudeM);
    formData.append('focalLengthMm', focalLengthMm);
    formData.append('pitchDeg', pitchDeg);
    formData.append('yawDeg', yawDeg);
    for (const file of selectedFiles) {
      formData.append('files', file);
    }

    try {
      // XMLHttpRequest gives real upload progress events
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/uploads');
        const token = getAuthToken();
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setProgress(Math.round((evt.loaded / evt.total) * 90));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setProgress(100);
            resolve();
          } else {
            try {
              const parsed = JSON.parse(xhr.responseText);
              reject(new Error(parsed.error || `Upload error (${xhr.status})`));
            } catch {
              reject(new Error(`Upload failed (${xhr.status})`));
            }
          }
        };
        xhr.onerror = () => reject(new Error('Network error during file upload.'));
        xhr.send(formData);
      });

      await onRefresh();
      setSuccessMsg(`Uploaded ${selectedFiles.length} file(s) and registered GNSS camera telemetry.`);
      setSelectedFiles([]);
      setPreviews([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Form */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Ingest Satellite, UAV &amp; Geospatial Data
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Supports JPG, PNG, MP4, MOV, GeoJSON, CSV, and TIFF/GeoTIFF (up to 50 MB per file).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewDisaster(!showNewDisaster)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Event
            </button>
          </div>

          {showNewDisaster && (
            <form
              onSubmit={handleCreateDisaster}
              className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3"
            >
              <p className="text-xs font-semibold text-slate-800">Register New Disaster Event</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Event title (e.g. River Basin Flash Flood)"
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  required
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value)}
                  placeholder="Region / District"
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as DisasterType)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                >
                  <option value="flood">Flood</option>
                  <option value="earthquake">Earthquake</option>
                  <option value="cyclone">Cyclone</option>
                  <option value="landslide">Landslide</option>
                  <option value="wildfire">Wildfire</option>
                </select>
                <select
                  value={newSeverity}
                  onChange={(e) => setNewSeverity(e.target.value as DisasterSeverity)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                >
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="severe">Severe</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewDisaster(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold bg-[#0A1628] text-white rounded-md cursor-pointer"
                >
                  Create Event
                </button>
              </div>
            </form>
          )}

          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-medium text-slate-700">
                Target Disaster Event
                <select
                  value={selectedDisasterId}
                  onChange={(e) => setSelectedDisasterId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  {disasters.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.type})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Imagery / Telemetry Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as UploadCategory)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="uav_image">UAV / Drone Image</option>
                  <option value="uav_video">UAV Video Feed (MP4/MOV)</option>
                  <option value="satellite">Satellite Orthophoto</option>
                  <option value="before_image">Before-Disaster Reference Image</option>
                  <option value="after_image">After-Disaster Assessment Image</option>
                  <option value="geospatial">Geospatial File (GeoJSON / TIFF)</option>
                  <option value="metadata">GPS/GNSS or Camera Metadata (CSV)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-medium text-slate-700">
                Capture Date &amp; Time (UTC)
                <input
                  type="datetime-local"
                  value={captureTime}
                  onChange={(e) => setCaptureTime(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Location / Sector Label
                <input
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </label>
            </div>

            {/* Drone GPS & Camera Intrinsics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-md">
              <label className="block text-xs text-slate-600">
                GNSS Latitude
                <input
                  type="number"
                  step="0.0001"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
              </label>
              <label className="block text-xs text-slate-600">
                GNSS Longitude
                <input
                  type="number"
                  step="0.0001"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Altitude (m AGL)
                <input
                  type="number"
                  value={altitudeM}
                  onChange={(e) => setAltitudeM(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Focal Length (mm)
                <input
                  type="number"
                  value={focalLengthMm}
                  onChange={(e) => setFocalLengthMm(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Camera Pitch (deg)
                <input
                  type="number"
                  value={pitchDeg}
                  onChange={(e) => setPitchDeg(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Heading / Yaw (deg)
                <input
                  type="number"
                  value={yawDeg}
                  onChange={(e) => setYawDeg(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
              </label>
            </div>

            {/* File Dropzone */}
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-lg p-6 cursor-pointer bg-slate-50/70 transition-colors">
              <UploadCloud className="w-7 h-7 text-blue-700 mb-2" />
              <span className="text-xs font-semibold text-slate-800">
                Click to choose individual or multiple files
              </span>
              <span className="text-xs text-slate-500 mt-1">
                JPG, JPEG, PNG, MP4, MOV, GeoJSON, CSV, TIFF/GeoTIFF
              </span>
              <input
                type="file"
                multiple
                accept={ACCEPTED_EXT}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {previews.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {previews.map((p) => (
                  <div key={p.name} className="border border-slate-200 rounded-md p-2 bg-white">
                    {p.kind === 'image' && (
                      <img
                        src={p.url}
                        alt={p.name}
                        className="w-full h-24 object-cover rounded"
                      />
                    )}
                    {p.kind === 'video' && (
                      <video src={p.url} controls className="w-full h-24 object-cover rounded" />
                    )}
                    {p.kind === 'other' && (
                      <div className="w-full h-24 flex items-center justify-center bg-slate-100 rounded">
                        <FileJson className="w-6 h-6 text-slate-500" />
                      </div>
                    )}
                    <p className="text-xs text-slate-700 truncate mt-1.5">{p.name}</p>
                  </div>
                ))}
              </div>
            )}

            {uploading && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Uploading &amp; validating geospatial payload...</span>
                  <span className="font-mono tabular-nums">{progress}%</span>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-600 h-full transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                {error}
              </p>
            )}
            {successMsg && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-3">
                {successMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-2.5 px-4 bg-[#0A1628] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
            >
              {uploading ? 'Uploading...' : 'Upload & Register Imagery'}
            </button>
          </form>
        </div>

        {/* Uploaded Repository */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Ingested Imagery &amp; Sensor Feeds ({uploadedFiles.length})
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Select any ingested feed to trigger the 6-agent AI analysis workflow.
          </p>

          <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
            {uploadedFiles.map((file) => {
              const isVideo = file.category === 'uav_video';
              const isImage =
                file.mimeType.startsWith('image/') &&
                !file.originalName.toLowerCase().endsWith('.tif') &&
                !file.originalName.toLowerCase().endsWith('.tiff');

              return (
                <div
                  key={file.id}
                  className="border border-slate-200 rounded-md p-3 flex items-start gap-3"
                >
                  <div className="w-20 h-16 shrink-0 bg-slate-100 rounded overflow-hidden flex items-center justify-center">
                    {isImage ? (
                      <img
                        src={file.url}
                        alt={file.originalName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : isVideo ? (
                      <FileVideo className="w-6 h-6 text-blue-700" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-slate-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {file.originalName}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {file.category.replace('_', ' ')} · {file.lat.toFixed(4)}, {file.lng.toFixed(4)}
                      {file.isSimulated ? ' · Simulated Demo' : ''}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onStartAgentAnalysis(file)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Start AI Analysis
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
