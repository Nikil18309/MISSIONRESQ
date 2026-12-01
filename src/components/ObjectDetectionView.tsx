import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, ScanSearch, Sparkles } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  DetectionClass,
  ObjectDetection,
  UploadedFileRecord,
  UserRole,
  VideoProcessingTask,
} from '../types';

interface ObjectDetectionViewProps {
  uploadedFiles: UploadedFileRecord[];
  detections: ObjectDetection[];
  videoTasks: VideoProcessingTask[];
  userRole: UserRole;
  onRefresh: () => Promise<void>;
}

const CLASS_COLORS: Record<DetectionClass, string> = {
  person: '#DC2626',
  vehicle: '#2563EB',
  building: '#D97706',
  road: '#16A34A',
  flooded_region: '#0284C7',
  damaged_infrastructure: '#EA580C',
};

function drawAnnotatedCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  dets: ObjectDetection[]
) {
  canvas.width = img.naturalWidth || 1200;
  canvas.height = img.naturalHeight || 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  dets.forEach((d) => {
    const [ymin, xmin, ymax, xmax] = d.bbox;
    const x = (xmin / 1000) * canvas.width;
    const y = (ymin / 1000) * canvas.height;
    const w = ((xmax - xmin) / 1000) * canvas.width;
    const h = ((ymax - ymin) / 1000) * canvas.height;
    const color = CLASS_COLORS[d.objectClass] || '#1D4ED8';

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, canvas.width / 380);
    ctx.strokeRect(x, y, w, h);

    const tag = `${d.objectClass.replace('_', ' ')} ${(d.confidence * 100).toFixed(0)}%`;
    ctx.font = `600 ${Math.max(13, Math.round(canvas.width / 65))}px "Public Sans", sans-serif`;
    const textW = ctx.measureText(tag).width + 14;
    const labelH = Math.max(22, Math.round(canvas.width / 42));
    const labelY = Math.max(0, y - labelH);

    ctx.fillStyle = color;
    ctx.fillRect(x, labelY, textW, labelH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(tag, x + 7, labelY + labelH - 6);
  });
}

export function ObjectDetectionView({
  uploadedFiles,
  detections,
  videoTasks,
  userRole,
  onRefresh,
}: ObjectDetectionViewProps) {
  const imageFiles = uploadedFiles.filter(
    (f) =>
      f.category !== 'uav_video' &&
      f.category !== 'geospatial' &&
      f.category !== 'metadata'
  );
  const videoFiles = uploadedFiles.filter((f) => f.category === 'uav_video');

  const [activeModeTab, setActiveModeTab] = useState<'image' | 'video'>('image');
  const [selectedFileId, setSelectedFileId] = useState(
    imageFiles.find((f) => f.id === 'file-uav-flood-01')?.id || imageFiles[0]?.id || ''
  );
  const [analysisMode, setAnalysisMode] = useState<'live_ai' | 'demo_simulation'>('live_ai');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const annotatedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedFile = imageFiles.find((f) => f.id === selectedFileId) || imageFiles[0];
  const fileDetections = selectedFile
    ? detections.filter((d) => d.fileId === selectedFile.id)
    : [];

  // Video processing state
  const [selectedVideoId, setSelectedVideoId] = useState(videoFiles[0]?.id || '');
  const [videoFrames, setVideoFrames] = useState<
    Array<{ frameIndex: number; timestampSec: number; dataUrl: string; detections: ObjectDetection[] }>
  >([]);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [videoStatus, setVideoStatus] = useState<string | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const videoAnnotatedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!selectedFile || !annotatedCanvasRef.current) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (annotatedCanvasRef.current) {
        drawAnnotatedCanvas(annotatedCanvasRef.current, img, fileDetections);
      }
    };
    img.src = selectedFile.url;
  }, [selectedFile, fileDetections]);

  // Draw active video frame with bounding boxes
  useEffect(() => {
    const frame = videoFrames[activeFrameIdx];
    if (!frame || !videoAnnotatedCanvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      if (videoAnnotatedCanvasRef.current) {
        drawAnnotatedCanvas(videoAnnotatedCanvasRef.current, img, frame.detections);
      }
    };
    img.src = frame.dataUrl;
  }, [videoFrames, activeFrameIdx]);

  async function handleRunImageDetection() {
    if (!selectedFile) return;
    setError(null);
    setRunning(true);
    try {
      await apiFetch('/api/analysis/detect', {
        method: 'POST',
        body: JSON.stringify({ fileId: selectedFile.id, mode: analysisMode }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Object detection failed.');
    } finally {
      setRunning(false);
    }
  }

  function handleDownloadAnnotatedPng() {
    if (!annotatedCanvasRef.current || !selectedFile) return;
    const url = annotatedCanvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `annotated_${selectedFile.originalName.replace(/\.[^.]+$/, '')}.png`;
    a.click();
  }

  async function handleProcessVideo() {
    const vidFile = videoFiles.find((f) => f.id === selectedVideoId);
    if (!vidFile || !videoPreviewRef.current) {
      setError('Upload an MP4 or MOV UAV video in the Data Upload tab first.');
      return;
    }

    setError(null);
    setRunning(true);
    setVideoStatus('Extracting key UAV frames...');

    try {
      const video = videoPreviewRef.current;
      await new Promise<void>((resolve, reject) => {
        if (video.readyState >= 1) {
          resolve();
          return;
        }
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Unable to decode video stream in browser.'));
      });

      const duration = Math.max(1, video.duration || 4);
      const sampleCount = Math.min(4, Math.max(2, Math.floor(duration)));
      const extracted: Array<{
        frameIndex: number;
        timestampSec: number;
        imageBase64: string;
        mimeType: string;
        dataUrl: string;
      }> = [];

      const offCanvas = document.createElement('canvas');
      offCanvas.width = video.videoWidth || 960;
      offCanvas.height = video.videoHeight || 540;
      const ctx = offCanvas.getContext('2d');

      for (let i = 0; i < sampleCount; i++) {
        const ts = Number(((i / sampleCount) * duration).toFixed(2));
        video.currentTime = ts;
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
        });
        if (ctx) {
          ctx.drawImage(video, 0, 0, offCanvas.width, offCanvas.height);
          const dataUrl = offCanvas.toDataURL('image/jpeg', 0.85);
          extracted.push({
            frameIndex: i,
            timestampSec: ts,
            imageBase64: dataUrl.split(',')[1],
            mimeType: 'image/jpeg',
            dataUrl,
          });
        }
      }

      setVideoStatus('Running AI object detection across extracted frames...');
      const res = await apiFetch<{ task: VideoProcessingTask }>('/api/analysis/video', {
        method: 'POST',
        body: JSON.stringify({
          fileId: vidFile.id,
          mode: analysisMode,
          frames: extracted.map(({ frameIndex, timestampSec, imageBase64, mimeType }) => ({
            frameIndex,
            timestampSec,
            imageBase64,
            mimeType,
          })),
        }),
      });

      const mergedFrames = extracted.map((f) => ({
        frameIndex: f.frameIndex,
        timestampSec: f.timestampSec,
        dataUrl: f.dataUrl,
        detections:
          res.task.frameDetections.find((fd) => fd.frameIndex === f.frameIndex)?.detections ?? [],
      }));

      setVideoFrames(mergedFrames);
      setActiveFrameIdx(0);
      setVideoStatus(`Processed ${mergedFrames.length} frames (${res.task.detectionsCount} detections).`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video processing failed.');
      setVideoStatus(null);
    } finally {
      setRunning(false);
    }
  }

  async function handleExportAnnotatedVideo() {
    if (videoFrames.length === 0 || !videoAnnotatedCanvasRef.current) return;
    const canvas = videoAnnotatedCanvasRef.current;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setError('Annotated WebM recording is unsupported in this browser; download individual annotated frames instead.');
      return;
    }

    const stream = canvas.captureStream(2);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `annotated_uav_video_${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
    };

    recorder.start();
    for (let i = 0; i < videoFrames.length; i++) {
      setActiveFrameIdx(i);
      await new Promise((r) => setTimeout(r, 850));
    }
    recorder.stop();
  }

  async function handleVerifyDetection(id: string, currentStatus: ObjectDetection['verificationStatus']) {
    try {
      await apiFetch(`/api/detections/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: currentStatus === 'field_verified' ? 'ai_estimate' : 'field_verified',
        }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update verification state.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-md">
          <button
            type="button"
            onClick={() => setActiveModeTab('image')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
              activeModeTab === 'image' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <ScanSearch className="w-3.5 h-3.5" />
            Satellite &amp; UAV Images
          </button>
          <button
            type="button"
            onClick={() => setActiveModeTab('video')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
              activeModeTab === 'video' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            UAV Video Pipeline
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={analysisMode}
            onChange={(e) => setAnalysisMode(e.target.value as 'live_ai' | 'demo_simulation')}
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white"
          >
            <option value="live_ai">Live AI Vision (Gemini 4 Hydrogen)</option>
            <option value="demo_simulation">Simulated Demo Baseline</option>
          </select>

          {activeModeTab === 'image' ? (
            <>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white max-w-xs"
              >
                {imageFiles.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.originalName} ({f.category})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={running || !selectedFile}
                onClick={handleRunImageDetection}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {running ? 'Detecting Objects...' : 'Run Object Detection'}
              </button>
              <button
                type="button"
                onClick={handleDownloadAnnotatedPng}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Annotated PNG
              </button>
            </>
          ) : (
            <>
              <select
                value={selectedVideoId}
                onChange={(e) => setSelectedVideoId(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white max-w-xs"
              >
                {videoFiles.length === 0 ? (
                  <option value="">No UAV video uploaded yet</option>
                ) : (
                  videoFiles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.originalName}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={running || videoFiles.length === 0}
                onClick={handleProcessVideo}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                {running ? 'Processing Frames...' : 'Process UAV Video'}
              </button>
              {videoFrames.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportAnnotatedVideo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Annotated Video
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
          {error}
        </div>
      )}
      {videoStatus && (
        <div className="p-3 rounded-md bg-blue-50 border border-blue-200 text-blue-900 text-xs">
          {videoStatus}
        </div>
      )}

      {activeModeTab === 'image' && selectedFile && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-3">
              <span className="font-semibold text-slate-900">Original Raw Imagery</span>
              <span>{selectedFile.locationLabel}</span>
            </div>
            <img
              src={selectedFile.url}
              alt={selectedFile.originalName}
              referrerPolicy="no-referrer"
              className="w-full rounded border border-slate-200 object-contain max-h-[420px] bg-slate-950"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-3">
              <span className="font-semibold text-slate-900">
                AI-Annotated Output ({fileDetections.length} detections)
              </span>
              <span>
                {fileDetections.some((d) => !d.isSimulated)
                  ? 'Includes Live AI Predictions'
                  : 'Simulated Demo Baseline'}
              </span>
            </div>
            <canvas
              ref={annotatedCanvasRef}
              className="w-full rounded border border-slate-200 max-h-[420px] object-contain bg-slate-950"
            />
          </div>
        </div>
      )}

      {activeModeTab === 'video' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          {videoFiles.length === 0 ? (
            <p className="text-xs text-slate-600">
              No MP4 or MOV UAV videos uploaded yet. Upload a short drone video clip in the{' '}
              <strong>Data Upload</strong> module to extract frames, detect objects over time, and
              export an annotated WebM output.
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-semibold text-slate-800 mb-2">Source UAV Video Feed</p>
                <video
                  ref={videoPreviewRef}
                  src={videoFiles.find((v) => v.id === selectedVideoId)?.url || videoFiles[0]?.url}
                  controls
                  crossOrigin="anonymous"
                  className="w-full rounded border border-slate-200 bg-slate-950 max-h-80"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800 mb-2">
                  Annotated Frame Inspector
                </p>
                <canvas
                  ref={videoAnnotatedCanvasRef}
                  className="w-full rounded border border-slate-200 bg-slate-950 max-h-80 object-contain"
                />
                {videoFrames.length > 0 && (
                  <div className="flex items-center gap-2 mt-3">
                    {videoFrames.map((f, idx) => (
                      <button
                        key={f.frameIndex}
                        type="button"
                        onClick={() => setActiveFrameIdx(idx)}
                        className={`px-2.5 py-1 text-xs font-mono rounded border cursor-pointer ${
                          activeFrameIdx === idx
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {f.timestampSec}s ({f.detections.length})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {videoTasks.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-800 mb-2">Completed Video Tasks</p>
              <div className="space-y-2">
                {videoTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded px-3 py-2"
                  >
                    <span className="font-medium text-slate-900">{t.fileName}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {t.processedFrames}/{t.totalFrames} frames · {t.detectionsCount} detections
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detection Metadata Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Georeferenced Object Detection Log
          </h3>
          <span className="text-xs text-slate-500">
            Showing {fileDetections.length} detections for active image ({detections.length} total)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Class</th>
                <th className="py-2.5 px-4 font-semibold">Label</th>
                <th className="py-2.5 px-4 font-semibold text-right">Confidence</th>
                <th className="py-2.5 px-4 font-semibold">BBox [y1,x1,y2,x2]</th>
                <th className="py-2.5 px-4 font-semibold">Est. WGS84</th>
                <th className="py-2.5 px-4 font-semibold">Provenance</th>
                <th className="py-2.5 px-4 font-semibold text-right">Field Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fileDetections.map((det) => (
                <tr key={det.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {det.objectClass.replace('_', ' ')}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{det.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                    {(det.confidence * 100).toFixed(0)}%
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                    [{det.bbox.join(', ')}]
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                    {det.lat.toFixed(5)}, {det.lng.toFixed(5)} (±{det.positionalAccuracyM}m)
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {det.isSimulated ? 'Simulated Demo' : 'Live AI'} ·{' '}
                    {det.verificationStatus === 'field_verified' ? 'Field Verified' : 'AI Estimate'}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {(userRole === 'administrator' || userRole === 'officer') && (
                      <button
                        type="button"
                        onClick={() => handleVerifyDetection(det.id, det.verificationStatus)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                          det.verificationStatus === 'field_verified'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {det.verificationStatus === 'field_verified' ? 'Verified' : 'Verify Field'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
