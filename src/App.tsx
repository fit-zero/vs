import { useEffect, useRef, useState } from 'react';
import { AccessShareSheet } from './components/AccessShareSheet';
import { AccountSecurityView } from './components/AccountSecurityView';
import { CinemaPlayerModal } from './components/CinemaPlayerModal';
import { CodeExplorerView } from './components/CodeExplorerView';
import { ExploreSharedView } from './components/ExploreSharedView';
import { MyVaultView } from './components/MyVaultView';
import { PasswordGateModal } from './components/PasswordGateModal';
import { TopBar, type ActiveTab } from './components/TopBar';
import { UploadVideoModal, type UploadSubmitPayload } from './components/UploadVideoModal';
import { DEMO_ACCOUNTS, INITIAL_VIDEOS } from './data/seedVideos';
import type {
  AccessMode,
  ResolutionKey,
  TranscodeJob,
  UserAccount,
  VaultVideo,
} from './types/streamvault';
import {
  createEmptyVariants,
  evaluateVideoAccess,
  extractShareCode,
  generateSaltHex,
  generateShareCode,
  hashPasswordSha256,
  RESOLUTION_LADDER,
  verifyPasswordSha256,
} from './utils/streamvault';
import { downloadAndroidProjectZip } from './utils/zipExporter';

const STORAGE_VIDEOS_KEY = 'streamvault_videos_v1';
const STORAGE_USER_KEY = 'streamvault_active_user_v1';

function loadInitialVideos(): VaultVideo[] {
  try {
    const raw = localStorage.getItem(STORAGE_VIDEOS_KEY);
    if (!raw) return INITIAL_VIDEOS;
    const parsed = JSON.parse(raw) as VaultVideo[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_VIDEOS;
  } catch {
    return INITIAL_VIDEOS;
  }
}

function loadInitialUser(): UserAccount {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (!raw) return DEMO_ACCOUNTS[0];
    const parsed = JSON.parse(raw) as UserAccount;
    return parsed?.uid ? parsed : DEMO_ACCOUNTS[0];
  } catch {
    return DEMO_ACCOUNTS[0];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('vault');
  const [videos, setVideos] = useState<VaultVideo[]>(loadInitialVideos);
  const [currentUser, setCurrentUser] = useState<UserAccount>(loadInitialUser);
  const [transcodeJobs, setTranscodeJobs] = useState<TranscodeJob[]>([]);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [playerVideoId, setPlayerVideoId] = useState<string | null>(null);
  const [shareSheetVideoId, setShareSheetVideoId] = useState<string | null>(null);
  const [passwordGateTarget, setPasswordGateTarget] = useState<VaultVideo | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  const cancelledJobIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      const serializable = videos.map(({ playbackObjectUrl: _blob, ...rest }) => rest);
      localStorage.setItem(STORAGE_VIDEOS_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota warnings
    }
  }, [videos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(currentUser));
    } catch {
      // Ignore
    }
  }, [currentUser]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const myVideos = videos.filter((v) => v.ownerId === currentUser.uid);
  const playerVideo = videos.find((v) => v.id === playerVideoId) ?? null;
  const shareSheetVideo = videos.find((v) => v.id === shareSheetVideoId) ?? null;

  const handleDownloadZip = async () => {
    setIsDownloadingZip(true);
    try {
      const count = await downloadAndroidProjectZip();
      showToast(`ดาวน์โหลดโค้ด StreamVault Android (${count} ไฟล์) เรียบร้อยแล้ว`);
    } catch {
      showToast('ไม่สามารถสร้างไฟล์ ZIP ได้');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const startBackgroundTranscode = (videoId: string, title: string) => {
    const jobId = `job_${videoId}`;
    setTranscodeJobs((prev) => [
      ...prev,
      {
        id: jobId,
        videoId,
        title,
        currentResolution: '360p',
        stepIndex: 1,
        totalSteps: 4,
        progress: 5,
        cancelled: false,
      },
    ]);

    let step = 0;
    let subProgress = 0;

    const timer = window.setInterval(() => {
      if (cancelledJobIds.current.has(jobId)) {
        window.clearInterval(timer);
        setVideos((prev) =>
          prev.map((v) =>
            v.id === videoId
              ? {
                  ...v,
                  transcodeStatus: step > 0 ? 'PARTIAL' : 'FAILED',
                  currentTranscodeLabel: 'ยกเลิกการแปลงไฟล์แล้ว',
                }
              : v,
          ),
        );
        return;
      }

      subProgress += 34;
      if (subProgress >= 100) {
        const completedRes: ResolutionKey = RESOLUTION_LADDER[step].key;
        const doneCount = step + 1;
        const overallPct = Math.round((doneCount / RESOLUTION_LADDER.length) * 100);

        setVideos((prev) =>
          prev.map((v) => {
            if (v.id !== videoId) return v;
            const nextVariants = {
              ...v.variants,
              [completedRes]: { ...v.variants[completedRes], ready: true },
            };
            const allDone = doneCount === RESOLUTION_LADDER.length;
            return {
              ...v,
              variants: nextVariants,
              transcodeProgress: overallPct,
              transcodeStatus: allDone ? 'COMPLETED' : 'PROCESSING',
              currentTranscodeLabel: allDone
                ? 'แปลงครบ 4 ระดับ (360p–1080p)'
                : `เสร็จสิ้น ${completedRes} (${doneCount}/4)`,
            };
          }),
        );

        step++;
        subProgress = 0;

        if (step >= RESOLUTION_LADDER.length) {
          window.clearInterval(timer);
          setTranscodeJobs((prev) => prev.filter((j) => j.id !== jobId));
          showToast(`แปลงไฟล์ "${title}" ครบ 360p–1080p แล้ว`);
          return;
        }
      }

      const activeRes = RESOLUTION_LADDER[step].key;
      const overallPct = Math.min(99, Math.round(((step * 100 + subProgress) / 400) * 100));
      setTranscodeJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                currentResolution: activeRes,
                stepIndex: step + 1,
                progress: overallPct,
              }
            : j,
        ),
      );
    }, 320);
  };

  const handleUploadSubmit = (payload: UploadSubmitPayload) => {
    const id = `vid_${Date.now()}`;
    const now = Date.now();
    const variants = createEmptyVariants(payload.sizeBytes);
    if (!payload.transcodeLocally) {
      variants['360p'].ready = true;
      variants['480p'].ready = true;
      variants['720p'].ready = true;
      variants['1080p'].ready = true;
    }

    const newVideo: VaultVideo = {
      id,
      ownerId: currentUser.uid,
      ownerEmail: currentUser.email,
      ownerName: currentUser.name,
      title: payload.title,
      originalFileName: payload.fileName,
      mimeType: payload.mimeType,
      durationSec: payload.durationSec,
      originalSizeBytes: payload.sizeBytes,
      posterUrl: payload.posterUrl,
      playbackObjectUrl: payload.playbackObjectUrl,
      remoteSourceUrl: payload.remoteSourceUrl,
      remoteResolvedUrl: payload.remoteResolvedUrl,
      remoteEmbedUrl: payload.remoteEmbedUrl,
      remoteStreamKind: payload.remoteStreamKind,
      remoteProvider: payload.remoteProvider,
      remoteHeaders: payload.remoteHeaders,
      accessMode: payload.accessMode,
      allowedEmails: [],
      shareCode: generateShareCode(),
      passwordProtected: false,
      passwordSalt: '',
      passwordHash: '',
      expiresAt: null,
      linkRevoked: false,
      transcodeStatus: payload.transcodeLocally ? 'PROCESSING' : 'COMPLETED',
      transcodeProgress: payload.transcodeLocally ? 5 : 100,
      currentTranscodeLabel: payload.transcodeLocally
        ? payload.remoteProvider
          ? `กำลังดึงไฟล์จาก ${payload.remoteProvider} และแปลง 360p–1080p...`
          : 'กำลังแปลง 360p–1080p เบื้องหลัง...'
        : `เชื่อมต่อสตรีม ${payload.remoteProvider ?? 'URL'} (ABR) แล้ว`,
      variants,
      viewCount: 0,
      accessLogs: [],
      createdAt: now,
      updatedAt: now,
    };

    setVideos((prev) => [newVideo, ...prev]);
    if (payload.transcodeLocally) {
      startBackgroundTranscode(id, payload.title);
      showToast(`ส่ง "${payload.title}" เข้าคิวแปลงไฟล์ 360p–1080p แล้ว`);
    } else {
      showToast(`นำเข้าสตรีม "${payload.title}" จาก URL เรียบร้อยแล้ว`);
    }
  };

  const handleCancelTranscode = (jobId: string) => {
    cancelledJobIds.current.add(jobId);
    setTranscodeJobs((prev) => prev.filter((j) => j.id !== jobId));
  };

  const openPlayerWithLogging = (video: VaultVideo) => {
    setVideos((prev) =>
      prev.map((v) =>
        v.id === video.id
          ? {
              ...v,
              viewCount: v.viewCount + 1,
              accessLogs: [
                {
                  id: `log_${Date.now()}`,
                  eventType: 'STREAM',
                  actorEmail: currentUser.email,
                  resolutionPlayed: 'AUTO_ABR',
                  timestamp: Date.now(),
                },
                ...v.accessLogs,
              ],
            }
          : v,
      ),
    );
    setPlayerVideoId(video.id);
  };

  const handleRequestPlay = (video: VaultVideo, viaShareLink: boolean) => {
    const check = evaluateVideoAccess(video, currentUser, viaShareLink);
    if (!check.allowed) {
      if (check.reason === 'REVOKED') {
        showToast('ลิงก์แชร์นี้ถูกเจ้าของเพิกถอนแล้ว');
      } else if (check.reason === 'EXPIRED') {
        showToast('ลิงก์แชร์นี้หมดอายุแล้ว');
      } else if (check.reason === 'UNVERIFIED_EMAIL') {
        showToast('บัญชีของคุณยังไม่ได้ยืนยันอีเมล Google');
      } else {
        showToast('คุณไม่มีสิทธิ์เข้าถึงวิดีโอนี้');
      }
      return;
    }

    const isOwner = video.ownerId === currentUser.uid;
    if (!isOwner && video.passwordProtected) {
      setPasswordError(null);
      setPasswordGateTarget(video);
      return;
    }

    openPlayerWithLogging(video);
  };

  const handleOpenByShareInput = (rawInput: string) => {
    const code = extractShareCode(rawInput);
    if (!code) {
      showToast('รูปแบบลิงก์หรือรหัสแชร์ไม่ถูกต้อง (ตัวอย่าง: SVSTAGE42)');
      return;
    }
    const found = videos.find((v) => v.shareCode.toUpperCase() === code);
    if (!found) {
      showToast(`ไม่พบวิดีโอสำหรับรหัสแชร์ ${code}`);
      return;
    }
    handleRequestPlay(found, true);
  };

  const handlePasswordSubmit = async (password: string) => {
    if (!passwordGateTarget) return;
    const valid = await verifyPasswordSha256(
      password,
      passwordGateTarget.passwordSalt,
      passwordGateTarget.passwordHash,
    );

    if (valid) {
      const target = passwordGateTarget;
      setPasswordGateTarget(null);
      setPasswordError(null);
      openPlayerWithLogging(target);
    } else {
      setPasswordError('รหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง');
      setVideos((prev) =>
        prev.map((v) =>
          v.id === passwordGateTarget.id
            ? {
                ...v,
                accessLogs: [
                  {
                    id: `log_${Date.now()}`,
                    eventType: 'PASSWORD_FAILED',
                    actorEmail: currentUser.email,
                    resolutionPlayed: '-',
                    timestamp: Date.now(),
                  },
                  ...v.accessLogs,
                ],
              }
            : v,
        ),
      );
    }
  };

  const handleSaveShareSettings = async (payload: {
    videoId: string;
    accessMode: AccessMode;
    allowedEmails: string[];
    passwordProtected: boolean;
    newPassword: string;
    expiresAt: number | null;
  }) => {
    const existing = videos.find((v) => v.id === payload.videoId);
    if (!existing) return;

    let passwordSalt = existing.passwordSalt;
    let passwordHash = existing.passwordHash;

    if (payload.passwordProtected) {
      if (payload.newPassword) {
        passwordSalt = generateSaltHex();
        passwordHash = await hashPasswordSha256(payload.newPassword, passwordSalt);
      }
    } else {
      passwordSalt = '';
      passwordHash = '';
    }

    setVideos((prev) =>
      prev.map((v) =>
        v.id === payload.videoId
          ? {
              ...v,
              accessMode: payload.accessMode,
              allowedEmails: payload.allowedEmails,
              passwordProtected: payload.passwordProtected && Boolean(passwordHash),
              passwordSalt,
              passwordHash,
              expiresAt: payload.expiresAt,
              linkRevoked: false,
              updatedAt: Date.now(),
            }
          : v,
      ),
    );
    showToast('บันทึกการตั้งค่าสิทธิ์และลิงก์แชร์เรียบร้อยแล้ว');
  };

  const handleRevokeLink = (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) =>
        v.id === videoId ? { ...v, linkRevoked: true, updatedAt: Date.now() } : v,
      ),
    );
    showToast('เพิกถอนลิงก์แชร์ทันทีแล้ว');
  };

  const handleDeleteVideo = (video: VaultVideo) => {
    setVideos((prev) => prev.filter((v) => v.id !== video.id));
    if (playerVideoId === video.id) setPlayerVideoId(null);
    if (shareSheetVideoId === video.id) setShareSheetVideoId(null);
    showToast(`ลบ "${video.title}" ออกจากคลังแล้ว`);
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownloadZip={handleDownloadZip}
        isDownloadingZip={isDownloadingZip}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'vault' && (
          <MyVaultView
            videos={myVideos}
            transcodeJobs={transcodeJobs}
            onOpenUpload={() => setUploadOpen(true)}
            onCancelTranscode={handleCancelTranscode}
            onPlayVideo={(video) => handleRequestPlay(video, false)}
            onManageShare={(video) => setShareSheetVideoId(video.id)}
            onDeleteVideo={handleDeleteVideo}
          />
        )}

        {activeTab === 'explore' && (
          <ExploreSharedView
            allVideos={videos}
            currentUser={currentUser}
            onOpenByShareInput={handleOpenByShareInput}
            onPlayVideo={handleRequestPlay}
          />
        )}

        {activeTab === 'code' && (
          <CodeExplorerView
            onDownloadZip={handleDownloadZip}
            isDownloadingZip={isDownloadingZip}
          />
        )}

        {activeTab === 'account' && (
          <AccountSecurityView
            accounts={DEMO_ACCOUNTS}
            currentUser={currentUser}
            myVideos={myVideos}
            onSwitchAccount={(acc) => {
              setCurrentUser(acc);
              showToast(`สลับเป็นบัญชี ${acc.email} แล้ว`);
            }}
          />
        )}
      </main>

      {uploadOpen && (
        <UploadVideoModal
          onClose={() => setUploadOpen(false)}
          onSubmitUpload={handleUploadSubmit}
        />
      )}

      {playerVideo && (
        <CinemaPlayerModal
          video={playerVideo}
          isOwner={playerVideo.ownerId === currentUser.uid}
          onClose={() => setPlayerVideoId(null)}
          onOpenShareSheet={() => setShareSheetVideoId(playerVideo.id)}
        />
      )}

      {shareSheetVideo && (
        <AccessShareSheet
          video={shareSheetVideo}
          onClose={() => setShareSheetVideoId(null)}
          onSaveSettings={handleSaveShareSettings}
          onRevokeLink={handleRevokeLink}
        />
      )}

      {passwordGateTarget && (
        <PasswordGateModal
          video={passwordGateTarget}
          errorMessage={passwordError}
          onSubmitPassword={handlePasswordSubmit}
          onClose={() => {
            setPasswordGateTarget(null);
            setPasswordError(null);
          }}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#38BDF8]/40 bg-[#131722] px-4 py-3 text-xs font-medium text-slate-100 shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
