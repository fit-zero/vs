import { Film, Play, Plus, Search, Share2, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AccessMode, TranscodeJob, VaultVideo } from '../types/streamvault';
import { ACCESS_MODE_META, formatBytes, formatDuration } from '../utils/streamvault';

interface MyVaultViewProps {
  videos: VaultVideo[];
  transcodeJobs: TranscodeJob[];
  onOpenUpload: () => void;
  onCancelTranscode: (jobId: string) => void;
  onPlayVideo: (video: VaultVideo) => void;
  onManageShare: (video: VaultVideo) => void;
  onDeleteVideo: (video: VaultVideo) => void;
}

export function MyVaultView({
  videos,
  transcodeJobs,
  onOpenUpload,
  onCancelTranscode,
  onPlayVideo,
  onManageShare,
  onDeleteVideo,
}: MyVaultViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | AccessMode>('ALL');
  const [brokenPosters, setBrokenPosters] = useState<Record<string, boolean>>({});

  const totalBytes = useMemo(
    () =>
      videos.reduce((sum, v) => {
        const variantSum = Object.values(v.variants)
          .filter((item) => item.ready)
          .reduce((acc, item) => acc + item.sizeBytes, 0);
        return sum + variantSum;
      }, 0),
    [videos],
  );

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      const modeOk = filterMode === 'ALL' || v.accessMode === filterMode;
      const queryOk =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.originalFileName.toLowerCase().includes(q) ||
        v.shareCode.toLowerCase().includes(q);
      return modeOk && queryOk;
    });
  }, [videos, searchQuery, filterMode]);

  const activeJobs = transcodeJobs.filter((j) => !j.cancelled && j.progress < 100);

  return (
    <section className="space-y-8">
      {/* Header & Primary Action */}
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl [text-wrap:balance]">
            คลังวิดีโอของฉัน
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">
            ฝากไฟล์วิดีโอเฉพาะสกุลวิดีโอ แปลงความละเอียด 360p ถึง 1080p เบื้องหลังอัตโนมัติ และกำหนดสิทธิ์เข้าถึงได้ 4 ระดับ
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#090B10] transition-colors hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>อัปโหลดวิดีโอ</span>
        </button>
      </div>

      {/* Vault Summary Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
          <p className="text-xs font-medium text-slate-400">วิดีโอในคลัง</p>
          <p className="mt-2 text-2xl font-bold text-slate-100 tabular-nums">{videos.length} ไฟล์</p>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
          <p className="text-xs font-medium text-slate-400">พื้นที่ไฟล์แปลงรวม (360p–1080p)</p>
          <p className="mt-2 text-2xl font-bold text-[#38BDF8] tabular-nums">{formatBytes(totalBytes)}</p>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
          <p className="text-xs font-medium text-slate-400">คิวแปลงไฟล์เบื้องหลัง</p>
          <p className="mt-2 text-2xl font-bold text-slate-100 tabular-nums">
            {activeJobs.length > 0 ? `${activeJobs.length} งานกำลังทำงาน` : 'พร้อมรับงาน'}
          </p>
        </div>
      </div>

      {/* Active WorkManager Transcode Queue */}
      {activeJobs.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          {activeJobs.map((job) => (
            <div
              key={job.id}
              className="rounded-xl border border-[#F59E0B]/40 bg-[#131722] p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-100">{job.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#F59E0B] tabular-nums">
                    กำลังแปลง {job.currentResolution} · {job.progress}% ({job.stepIndex}/{job.totalSteps})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCancelTranscode(job.id)}
                  aria-label={`ยกเลิกการแปลงไฟล์ ${job.title}`}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#1C2233]">
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-200"
                  style={{ width: `${job.progress}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search & Access Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="vault-search" className="sr-only">
            ค้นหาวิดีโอในคลัง
          </label>
          <input
            id="vault-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อวิดีโอ ชื่อไฟล์ หรือรหัสแชร์..."
            className="h-11 w-full rounded-lg border border-slate-800 bg-[#131722] pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
          />
        </div>

        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto rounded-lg bg-[#131722] p-1 border border-slate-800/80">
          {(['ALL', 'PRIVATE', 'RESTRICTED', 'UNLISTED', 'PUBLIC'] as const).map((mode) => {
            const active = filterMode === mode;
            const label = mode === 'ALL' ? 'ทั้งหมด' : ACCESS_MODE_META[mode].shortLabel;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterMode(mode)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#1C2233] text-[#38BDF8]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Video Grid */}
      {filteredVideos.length === 0 ? (
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
          <h2 className="mt-4 text-base font-semibold text-slate-100">ไม่พบวิดีโอที่ตรงกับเงื่อนไข</h2>
          <p className="mt-1 text-sm text-slate-400">
            อัปโหลดไฟล์วิดีโอใหม่เพื่อให้ระบบแปลงความละเอียด 360p–1080p เบื้องหลัง หรือเปลี่ยนตัวกรองสิทธิ์
          </p>
          <button
            type="button"
            onClick={onOpenUpload}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#090B10] hover:bg-[#7DD3FC]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>อัปโหลดวิดีโอแรกของคุณ</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((video) => {
            const readyCount = Object.values(video.variants).filter((item) => item.ready).length;
            const posterBroken = brokenPosters[video.id];
            const isExpired = video.expiresAt !== null && video.expiresAt <= Date.now();

            return (
              <article
                key={video.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#131722] transition-colors hover:border-slate-700"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#1C2233]">
                  {!posterBroken && video.posterUrl ? (
                    <img
                      src={video.posterUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenPosters((prev) => ({ ...prev, [video.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#131722] to-[#1C2233] p-4 text-center">
                      <Film className="h-8 w-8 text-[#38BDF8]/80" aria-hidden="true" />
                      <span className="mt-2 line-clamp-1 text-xs font-medium text-slate-300">
                        {video.originalFileName}
                      </span>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200 tabular-nums">
                    <span className="font-mono">{formatDuration(video.durationSec)}</span>
                    <span className="font-mono">{readyCount}/4 ความละเอียด</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div className="space-y-1.5">
                    <h2 className="line-clamp-1 text-base font-semibold text-slate-100">
                      {video.title}
                    </h2>
                    <p className="text-xs text-slate-400 tabular-nums">
                      <span>{ACCESS_MODE_META[video.accessMode].thaiLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatBytes(video.originalSizeBytes)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{video.viewCount} ครั้ง</span>
                      {video.remoteProvider ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#38BDF8]">URL: {video.remoteProvider}</span>
                        </>
                      ) : null}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        video.linkRevoked || isExpired
                          ? 'text-[#EF4444]'
                          : readyCount === 4
                            ? 'text-[#10B981]'
                            : 'text-[#F59E0B]'
                      }`}
                    >
                      {video.linkRevoked
                        ? 'ลิงก์ถูกเพิกถอนแล้ว'
                        : isExpired
                          ? 'ลิงก์หมดอายุแล้ว'
                          : video.currentTranscodeLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => onPlayVideo(video)}
                      aria-label={`เล่นวิดีโอ "${video.title}"`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1C2233] px-3 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#252D43]"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>เล่น ABR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onManageShare(video)}
                      aria-label={`จัดการสิทธิ์และแชร์ "${video.title}"`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-[#1C2233]"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>สิทธิ์ / แชร์</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteVideo(video)}
                      aria-label={`ลบวิดีโอ "${video.title}"`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition-colors hover:border-[#EF4444]/50 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
