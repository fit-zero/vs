import { Film, Link2, Lock, Play, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { UserAccount, VaultVideo } from '../types/streamvault';
import { ACCESS_MODE_META, formatDuration, isVideoExpired } from '../utils/streamvault';

interface ExploreSharedViewProps {
  allVideos: VaultVideo[];
  currentUser: UserAccount;
  onOpenByShareInput: (input: string) => void;
  onPlayVideo: (video: VaultVideo, viaShareLink: boolean) => void;
}

export function ExploreSharedView({
  allVideos,
  currentUser,
  onOpenByShareInput,
  onPlayVideo,
}: ExploreSharedViewProps) {
  const [shareInput, setShareInput] = useState('');
  const [subTab, setSubTab] = useState<'public' | 'shared'>('public');
  const [query, setQuery] = useState('');
  const [brokenPosters, setBrokenPosters] = useState<Record<string, boolean>>({});

  const publicVideos = useMemo(
    () =>
      allVideos.filter(
        (v) => v.accessMode === 'PUBLIC' && !v.linkRevoked && !isVideoExpired(v),
      ),
    [allVideos],
  );

  const sharedWithMe = useMemo(() => {
    const email = currentUser.email.trim().toLowerCase();
    return allVideos.filter(
      (v) =>
        v.accessMode === 'RESTRICTED' &&
        !v.linkRevoked &&
        !isVideoExpired(v) &&
        v.allowedEmails.includes(email),
    );
  }, [allVideos, currentUser.email]);

  const activeList = subTab === 'public' ? publicVideos : sharedWithMe;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeList;
    return activeList.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.ownerName.toLowerCase().includes(q) ||
        v.ownerEmail.toLowerCase().includes(q),
    );
  }, [activeList, query]);

  return (
    <section className="space-y-8">
      <div className="space-y-2 border-b border-slate-800/80 pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl [text-wrap:balance]">
          สำรวจสาธารณะและเปิดผ่านลิงก์แชร์
        </h1>
        <p className="max-w-2xl text-sm text-slate-400">
          วางลิงก์ <span className="font-mono text-slate-300">streamvault://watch/...</span> หรือรหัสแชร์เพื่อเปิดดูวิดีโอแบบ Unlisted หรือ Restricted
        </p>
      </div>

      {/* Share Code / Deep Link Resolver */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onOpenByShareInput(shareInput);
        }}
        className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#131722] p-4 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Link2
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#38BDF8]"
            aria-hidden="true"
          />
          <label htmlFor="share-link-input" className="sr-only">
            วางลิงก์หรือรหัสแชร์
          </label>
          <input
            id="share-link-input"
            type="text"
            value={shareInput}
            onChange={(e) => setShareInput(e.target.value)}
            placeholder="เช่น streamvault://watch/SVSTAGE42 หรือ SVSTAGE42"
            className="h-11 w-full rounded-lg border border-slate-800 bg-[#090B10] pl-10 pr-4 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="min-h-[44px] whitespace-nowrap shrink-0 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#090B10] transition-colors hover:bg-[#7DD3FC]"
        >
          เปิดวิดีโอจากลิงก์
        </button>
      </form>

      {/* Sub-tabs & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-slate-800/80 bg-[#131722] p-1">
          <button
            type="button"
            onClick={() => setSubTab('public')}
            className={`min-h-[38px] whitespace-nowrap rounded-md px-4 py-1.5 text-xs font-medium transition-colors tabular-nums ${
              subTab === 'public'
                ? 'bg-[#1C2233] text-[#38BDF8]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            วิดีโอสาธารณะ ({publicVideos.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('shared')}
            className={`min-h-[38px] whitespace-nowrap rounded-md px-4 py-1.5 text-xs font-medium transition-colors tabular-nums ${
              subTab === 'shared'
                ? 'bg-[#1C2233] text-[#38BDF8]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            แชร์กับฉัน ({sharedWithMe.length})
          </button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="explore-search" className="sr-only">
            ค้นหาในหน้าสำรวจ
          </label>
          <input
            id="explore-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อเรื่องหรือผู้เผยแพร่..."
            className="h-11 w-full rounded-lg border border-slate-800 bg-[#131722] pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
          />
        </div>
      </div>

      {/* Feed Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
          <h2 className="mt-4 text-base font-semibold text-slate-100">
            {subTab === 'public' ? 'ไม่พบวิดีโอสาธารณะ' : 'ยังไม่มีวิดีโอที่แชร์กับบัญชีนี้'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {subTab === 'shared'
              ? `กำลังตรวจสอบสำหรับบัญชี ${currentUser.email} — ลองสลับบัญชีในแท็บ "บัญชี" เพื่อทดสอบสิทธิ์ RESTRICTED`
              : 'ลองค้นหาด้วยคำอื่น หรือเปิดวิดีโอแบบ Unlisted ผ่านรหัสแชร์ด้านบน'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((video) => {
            const broken = brokenPosters[video.id];
            return (
              <article
                key={video.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#131722]"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#1C2233]">
                  {!broken && video.posterUrl ? (
                    <img
                      src={video.posterUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenPosters((p) => ({ ...p, [video.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#1C2233]">
                      <Film className="h-8 w-8 text-slate-500" aria-hidden="true" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200 tabular-nums">
                    <span className="font-mono">{formatDuration(video.durationSec)}</span>
                    {video.passwordProtected && (
                      <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>มีรหัสผ่าน</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div className="space-y-1">
                    <h2 className="line-clamp-1 text-base font-semibold text-slate-100">
                      {video.title}
                    </h2>
                    <p className="text-xs text-slate-400 tabular-nums">
                      <span>{video.ownerName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{ACCESS_MODE_META[video.accessMode].thaiLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{video.viewCount} ครั้ง</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayVideo(video, false)}
                    aria-label={`รับชม "${video.title}"`}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#1C2233] px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#252D43]"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>เปิดรับชมด้วยตัวเล่น ABR</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
