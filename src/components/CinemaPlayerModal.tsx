import { Maximize2, Minimize2, Pause, Play, Share2, Wifi, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ResolutionKey, VaultVideo } from '../types/streamvault';
import {
  chooseAbrResolution,
  formatDuration,
  RESOLUTION_LADDER,
} from '../utils/streamvault';

interface CinemaPlayerModalProps {
  video: VaultVideo;
  isOwner: boolean;
  onClose: () => void;
  onOpenShareSheet: () => void;
}

const NETWORK_PRESETS: ReadonlyArray<{ label: string; kbps: number }> = [
  { label: 'เน็ตช้า 1.2 Mbps', kbps: 1200 },
  { label: '3G/4G 2.8 Mbps', kbps: 2800 },
  { label: 'Wi-Fi 5.5 Mbps', kbps: 5500 },
  { label: '5G/Fiber 14 Mbps', kbps: 14000 },
];

export function CinemaPlayerModal({
  video,
  isOwner,
  onClose,
  onOpenShareSheet,
}: CinemaPlayerModalProps) {
  const [autoMode, setAutoMode] = useState(true);
  const [bandwidthKbps, setBandwidthKbps] = useState(5500);
  const [manualResolution, setManualResolution] = useState<ResolutionKey>('720p');
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [remoteVideoError, setRemoteVideoError] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const posterImgRef = useRef<HTMLImageElement | null>(null);

  const directMediaSrc =
    video.playbackObjectUrl ??
    (!remoteVideoError &&
    !video.remoteEmbedUrl &&
    video.remoteResolvedUrl &&
    (video.remoteStreamKind === 'DIRECT_VIDEO' || video.remoteStreamKind === 'GENERIC_MEDIA_URL')
      ? video.remoteResolvedUrl
      : undefined);

  const usesCanvasFallback = !directMediaSrc && !video.remoteEmbedUrl;

  const activeResolution: ResolutionKey = autoMode
    ? chooseAbrResolution(video.variants, bandwidthKbps, false)
    : manualResolution;

  const activeVariant = video.variants[activeResolution];

  // Sync HTMLVideoElement speed & playback when real video source is attached
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isPlaying]);

  // Load poster into Image for Canvas synthesized cinema stream when no direct playable video/embed is present
  useEffect(() => {
    if (!usesCanvasFallback) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = video.posterUrl;
    img.onload = () => {
      posterImgRef.current = img;
    };
  }, [video.posterUrl, usesCanvasFallback]);

  // Canvas cinema renderer + timeline advancement for demo / non-CORS remote streams
  useEffect(() => {
    if (!usesCanvasFallback) return;

    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (isPlaying) {
        setCurrentTimeSec((prev) => {
          const next = prev + dt * playbackSpeed;
          return next >= video.durationSec ? 0 : next;
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#090B10';
          ctx.fillRect(0, 0, w, h);

          const img = posterImgRef.current;
          if (img) {
            const zoom = 1 + Math.sin(now * 0.00025) * 0.03;
            const dw = w * zoom;
            const dh = h * zoom;
            const dx = (w - dw) / 2;
            const dy = (h - dh) / 2;
            ctx.drawImage(img, dx, dy, dw, dh);
          }

          // Subtle cinema vignette
          const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.68);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, 'rgba(9,11,16,0.55)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [usesCanvasFallback, video.durationSec, isPlaying, playbackSpeed]);

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleSeek = (nextSec: number) => {
    setCurrentTimeSec(nextSec);
    if (videoRef.current) {
      videoRef.current.currentTime = nextSec;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-md"
    >
      <div
        ref={containerRef}
        className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-y-auto rounded-2xl border border-slate-800 bg-[#090B10] p-4 sm:p-6"
      >
        {/* Top Controls */}
        <div className="flex items-center justify-between gap-4 pb-4">
          <div className="min-w-0">
            <h2 id="player-dialog-title" className="truncate text-lg font-bold text-slate-100">
              {video.title}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-[#38BDF8] tabular-nums">
              {autoMode ? 'อัตโนมัติ (ABR)' : 'เลือกความคมชัดเอง'} · กำลังเล่น {activeResolution} ·{' '}
              {(bandwidthKbps / 1000).toFixed(1)} Mbps · บิตเรต {activeVariant?.bitrateKbps ?? 3200} kbps
              {video.remoteProvider ? ` · ${video.remoteProvider}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={onOpenShareSheet}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[#1C2233]"
              >
                <Share2 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>จัดการสิทธิ์</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'ออกจากเต็มหน้าจอ' : 'เต็มหน้าจอ'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-[#1C2233]"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดตัวเล่นวิดีโอ"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-[#1C2233]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Video Viewport */}
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black">
          {video.remoteEmbedUrl ? (
            <iframe
              src={video.remoteEmbedUrl}
              title={video.title}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : directMediaSrc ? (
            <video
              ref={videoRef}
              src={directMediaSrc}
              onError={() => setRemoteVideoError(true)}
              onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
              className="h-full w-full object-contain"
              playsInline
            />
          ) : (
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              aria-label={`ภาพวิดีโอ ${video.title}`}
              className="h-full w-full object-cover"
            />
          )}

          {!video.remoteEmbedUrl && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'หยุดชั่วคราว' : 'เล่นต่อ'}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#38BDF8] text-[#090B10] hover:bg-[#7DD3FC]"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>

                <span className="font-mono text-xs text-slate-200 tabular-nums">
                  {formatDuration(currentTimeSec)}
                </span>

                <input
                  type="range"
                  min={0}
                  max={Math.max(1, video.durationSec)}
                  step={0.5}
                  value={Math.min(currentTimeSec, video.durationSec)}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  aria-label="เลื่อนเวลาวิดีโอ"
                  className="h-1.5 flex-1 cursor-pointer accent-[#38BDF8]"
                />

                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {formatDuration(video.durationSec)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ABR & Speed Controls */}
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-800/90 bg-[#131722] p-4 lg:grid-cols-2">
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-slate-300">เลือกความคมชัด (สลับต่อเนื่องทันที)</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAutoMode(true)}
                className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  autoMode
                    ? 'bg-[#38BDF8] text-[#090B10]'
                    : 'bg-[#1C2233] text-slate-300 hover:text-white'
                }`}
              >
                อัตโนมัติ (ABR)
              </button>
              {[...RESOLUTION_LADDER].reverse().map((res) => {
                const ready = video.variants[res.key]?.ready;
                const active = !autoMode && manualResolution === res.key;
                return (
                  <button
                    key={res.key}
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      setAutoMode(false);
                      setManualResolution(res.key);
                    }}
                    className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                      active
                        ? 'bg-[#38BDF8] text-[#090B10]'
                        : 'bg-[#1C2233] text-slate-300 hover:text-white'
                    }`}
                  >
                    {res.label}
                  </button>
                );
              })}
            </div>

            <div className="pt-2">
              <p className="text-xs font-medium text-slate-300">ความเร็วในการเล่น</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackSpeed(spd)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 font-mono text-xs transition-colors tabular-nums ${
                      playbackSpeed === spd
                        ? 'bg-[#38BDF8] text-[#090B10] font-semibold'
                        : 'bg-[#1C2233] text-slate-300 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Real-time Network Bandwidth Simulator for ABR Auto */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Wifi className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>จำลองความเร็วอินเทอร์เน็ต (ทดสอบ ABR Auto)</span>
              </span>
              <span className="font-mono text-xs text-[#38BDF8] tabular-nums">
                {(bandwidthKbps / 1000).toFixed(1)} Mbps
              </span>
            </div>
            <input
              type="range"
              min={800}
              max={16000}
              step={200}
              value={bandwidthKbps}
              onChange={(e) => setBandwidthKbps(Number(e.target.value))}
              aria-label="จำลองความเร็วอินเทอร์เน็ต Mbps"
              className="h-1.5 w-full cursor-pointer accent-[#38BDF8]"
            />
            <div className="flex flex-wrap gap-1.5">
              {NETWORK_PRESETS.map((preset) => (
                <button
                  key={preset.kbps}
                  type="button"
                  onClick={() => {
                    setAutoMode(true);
                    setBandwidthKbps(preset.kbps);
                  }}
                  className={`min-h-[34px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs transition-colors ${
                    bandwidthKbps === preset.kbps
                      ? 'bg-[#1C2233] text-[#38BDF8] border border-[#38BDF8]/40'
                      : 'bg-[#090B10] text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
