import { Film, Globe, Link2, Upload, X } from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { AccessMode, RemoteStreamKind } from '../types/streamvault';
import {
  ACCESS_MODE_META,
  isSupportedVideoFile,
  parseCustomHeadersText,
  parseRemoteVideoUrl,
} from '../utils/streamvault';

export interface UploadSubmitPayload {
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  accessMode: AccessMode;
  playbackObjectUrl?: string;
  posterUrl: string;
  remoteSourceUrl?: string;
  remoteResolvedUrl?: string;
  remoteEmbedUrl?: string;
  remoteStreamKind?: RemoteStreamKind;
  remoteProvider?: string;
  remoteHeaders?: Record<string, string>;
  transcodeLocally: boolean;
}

interface UploadVideoModalProps {
  onClose: () => void;
  onSubmitUpload: (payload: UploadSubmitPayload) => void;
}

const STREAM_KIND_THAI: Record<RemoteStreamKind, string> = {
  DIRECT_VIDEO: 'ไฟล์วิดีโอตรง (Direct Video)',
  HLS_MANIFEST: 'สตรีม HLS Adaptive (.m3u8)',
  DASH_MANIFEST: 'สตรีม MPEG-DASH (.mpd)',
  CLOUD_DRIVE: 'ลิงก์คลาวด์ไดรฟ์ (Auto Direct Link)',
  EMBED_PLATFORM: 'แพลตฟอร์มวิดีโอฝังตัว (Embed)',
  LIVE_PROTOCOL: 'สตรีมสดโปรโตคอล (RTSP / RTMP)',
  GENERIC_MEDIA_URL: 'ลิงก์วิดีโอ/CDN ทั่วไป',
};

export function UploadVideoModal({ onClose, onSubmitUpload }: UploadVideoModalProps) {
  const [sourceMode, setSourceMode] = useState<'local' | 'remote'>('local');
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [remoteUrlInput, setRemoteUrlInput] = useState('');
  const [showHeaders, setShowHeaders] = useState(false);
  const [customHeadersText, setCustomHeadersText] = useState('');
  const [transcodeRemoteLocally, setTranscodeRemoteLocally] = useState(true);
  const [accessMode, setAccessMode] = useState<AccessMode>('PRIVATE');
  const [error, setError] = useState<string | null>(null);
  const [detectedDuration, setDetectedDuration] = useState<number>(84);

  const parsedRemote = useMemo(
    () => (sourceMode === 'remote' ? parseRemoteVideoUrl(remoteUrlInput) : null),
    [sourceMode, remoteUrlInput],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSupportedVideoFile(file.name, file.type)) {
      setSelectedFile(null);
      setError('ไม่อนุญาตไฟล์ประเภทนี้ — รองรับเฉพาะไฟล์วิดีโอ (.mp4, .mkv, .mov, .webm, .avi, .ts ฯลฯ)');
      return;
    }

    setError(null);
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }

    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setDetectedDuration(Math.round(probe.duration));
      }
      URL.revokeObjectURL(url);
    };
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (sourceMode === 'remote') {
      if (!parsedRemote) {
        setError('กรุณากรอก URL หรือลิงก์วิดีโอให้ถูกต้อง (เช่น https://..., drive.google.com/..., youtu.be/..., .m3u8, ipfs://...)');
        return;
      }

      const finalTitle = title.trim() || parsedRemote.suggestedTitle;
      const headers = parseCustomHeadersText(customHeadersText);
      const shouldTranscode = parsedRemote.supportsTranscode && transcodeRemoteLocally;

      onSubmitUpload({
        title: finalTitle,
        fileName: `${finalTitle.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, '_')}.${parsedRemote.suggestedExtension}`,
        mimeType: `video/${parsedRemote.suggestedExtension === 'mkv' ? 'x-matroska' : parsedRemote.suggestedExtension}`,
        sizeBytes: 128_600_000,
        durationSec: 145,
        accessMode,
        posterUrl: '/src/assets/images/cinema_alpine_drone_1797525287493.jpg',
        remoteSourceUrl: parsedRemote.normalizedUrl,
        remoteResolvedUrl: parsedRemote.resolvedUrl,
        remoteEmbedUrl: parsedRemote.embedUrl,
        remoteStreamKind: parsedRemote.streamKind,
        remoteProvider: parsedRemote.providerName,
        remoteHeaders: Object.keys(headers).length > 0 ? headers : undefined,
        transcodeLocally: shouldTranscode,
      });
      onClose();
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('กรุณาระบุชื่อวิดีโอ');
      return;
    }

    if (selectedFile) {
      const objectUrl = URL.createObjectURL(selectedFile);
      onSubmitUpload({
        title: cleanTitle,
        fileName: selectedFile.name,
        mimeType: selectedFile.type || 'video/mp4',
        sizeBytes: selectedFile.size,
        durationSec: detectedDuration,
        accessMode,
        playbackObjectUrl: objectUrl,
        posterUrl: '/src/assets/images/cinema_soundstage_studio_1797525287821.jpg',
        transcodeLocally: true,
      });
      onClose();
      return;
    }

    onSubmitUpload({
      title: cleanTitle,
      fileName: `${cleanTitle.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, '_')}.mp4`,
      mimeType: 'video/mp4',
      sizeBytes: 112_400_000,
      durationSec: 126,
      accessMode,
      posterUrl: '/src/assets/images/cinema_tokyo_night_1797525287118.jpg',
      transcodeLocally: true,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-[#131722] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <h2 id="upload-dialog-title" className="text-lg font-bold text-slate-100">
            อัปโหลดวิดีโอเข้าคลัง
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างอัปโหลด"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1C2233] hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Source Mode Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#090B10] p-1">
          <button
            type="button"
            aria-pressed={sourceMode === 'local'}
            onClick={() => {
              setSourceMode('local');
              setError(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold ${
              sourceMode === 'local'
                ? 'bg-[#1C2233] text-[#38BDF8]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ไฟล์จากเครื่อง</span>
          </button>
          <button
            type="button"
            aria-pressed={sourceMode === 'remote'}
            onClick={() => {
              setSourceMode('remote');
              setError(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold ${
              sourceMode === 'remote'
                ? 'bg-[#1C2233] text-[#38BDF8]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>อัพโหลดระยะไกลผ่าน URL</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {sourceMode === 'local' ? (
            <div>
              <label
                htmlFor="video-file-input"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#090B10] p-6 text-center transition-colors hover:border-[#38BDF8]"
              >
                {selectedFile ? (
                  <>
                    <Film className="h-8 w-8 text-[#38BDF8]" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-100">{selectedFile.name}</p>
                    <p className="mt-1 text-xs text-slate-400">คลิกเพื่อเปลี่ยนไฟล์วิดีโอ</p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-200">
                      เลือกไฟล์วิดีโอจากเครื่อง (.mp4, .mkv, .mov, .webm, .avi)
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      หรือกรอกชื่อเรื่องด้านล่างเพื่อนำเข้าคลิปตัวอย่างสำหรับทดสอบคิวแปลง 360p–1080p
                    </p>
                  </>
                )}
                <input
                  id="video-file-input"
                  type="file"
                  accept="video/*,.mkv,.mov,.avi,.webm,.flv,.3gp,.m4v,.ts"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#090B10] p-4">
              <div>
                <label htmlFor="remote-video-url-input" className="block text-xs font-medium text-slate-300">
                  URL หรือลิงก์วิดีโอ (รองรับทุกรูปแบบ)
                </label>
                <div className="relative mt-1.5">
                  <Link2
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#38BDF8]"
                    aria-hidden="true"
                  />
                  <input
                    id="remote-video-url-input"
                    type="text"
                    value={remoteUrlInput}
                    onChange={(e) => {
                      setRemoteUrlInput(e.target.value);
                      setError(null);
                    }}
                    placeholder="https://..., .mp4/.mkv/.m3u8/.mpd, Drive, Dropbox, YouTube, Vimeo, ipfs://, rtsp://"
                    className="h-11 w-full rounded-lg border border-slate-800 bg-[#131722] pl-9 pr-3 font-mono text-xs text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>

              {parsedRemote && (
                <div className="space-y-1 rounded-lg border border-slate-800/90 bg-[#131722] p-3 text-xs">
                  <p className="font-semibold text-[#10B981]">
                    ตรวจพบ: {STREAM_KIND_THAI[parsedRemote.streamKind]} · {parsedRemote.providerName}
                  </p>
                  <p className="truncate font-mono text-[11px] text-slate-400">
                    ปลายทาง: {parsedRemote.resolvedUrl}
                  </p>
                </div>
              )}

              {parsedRemote?.supportsTranscode && (
                <label className="flex cursor-pointer items-center justify-between gap-3 pt-1 text-xs text-slate-300">
                  <span>ดึงไฟล์เข้าคลังและแปลง 360p–1080p อัตโนมัติ</span>
                  <input
                    type="checkbox"
                    checked={transcodeRemoteLocally}
                    onChange={(e) => setTranscodeRemoteLocally(e.target.checked)}
                    className="h-4 w-4 accent-[#38BDF8]"
                  />
                </label>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setShowHeaders((v) => !v)}
                  className="text-xs font-medium text-[#38BDF8] hover:underline"
                >
                  {showHeaders ? 'ซ่อน HTTP Headers' : '+ เพิ่ม HTTP Headers (Referer / Bearer Token)'}
                </button>
                {showHeaders && (
                  <div className="mt-2">
                    <label htmlFor="remote-headers-input" className="sr-only">
                      Custom HTTP Headers
                    </label>
                    <textarea
                      id="remote-headers-input"
                      rows={2}
                      value={customHeadersText}
                      onChange={(e) => setCustomHeadersText(e.target.value)}
                      placeholder={'Referer: https://source.example.com\nAuthorization: Bearer your_token'}
                      className="w-full rounded-lg border border-slate-800 bg-[#131722] p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="upload-video-title" className="block text-xs font-medium text-slate-300">
              ชื่อวิดีโอ {sourceMode === 'remote' ? '(เว้นว่างเพื่อใช้ชื่อจากลิงก์อัตโนมัติ)' : ''}
            </label>
            <input
              id="upload-video-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={parsedRemote?.suggestedTitle ?? 'เช่น Midnight Reel — Director Cut'}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-800 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-300">สิทธิ์การมองเห็นเริ่มต้น</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(['PRIVATE', 'RESTRICTED', 'UNLISTED', 'PUBLIC'] as AccessMode[]).map((mode) => {
                const selected = accessMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAccessMode(mode)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-[#38BDF8] bg-[#1C2233]'
                        : 'border-slate-800 bg-[#090B10] hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-100">
                      {ACCESS_MODE_META[mode].thaiLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {ACCESS_MODE_META[mode].description}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#EF4444]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-[#1C2233]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-[#38BDF8] px-5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#7DD3FC]"
            >
              {sourceMode === 'remote'
                ? 'นำเข้าจาก URL และเริ่มทำงาน'
                : 'เริ่มอัปโหลดและแปลง 360p–1080p'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
