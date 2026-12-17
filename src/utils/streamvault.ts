import type {
  AccessMode,
  ParsedRemoteVideoUrl,
  ResolutionKey,
  UserAccount,
  VaultVideo,
  VideoVariant,
} from '../types/streamvault';

export const RESOLUTION_LADDER: ReadonlyArray<{
  key: ResolutionKey;
  label: string;
  height: number;
  bitrateKbps: number;
  sizeMultiplier: number;
}> = [
  { key: '360p', label: '360p SD', height: 360, bitrateKbps: 800, sizeMultiplier: 0.22 },
  { key: '480p', label: '480p SD', height: 480, bitrateKbps: 1400, sizeMultiplier: 0.38 },
  { key: '720p', label: '720p HD', height: 720, bitrateKbps: 3200, sizeMultiplier: 0.65 },
  { key: '1080p', label: '1080p FHD', height: 1080, bitrateKbps: 6500, sizeMultiplier: 1.0 },
];

export const ACCESS_MODE_META: Record<
  AccessMode,
  { thaiLabel: string; shortLabel: string; description: string }
> = {
  PRIVATE: {
    thaiLabel: 'ส่วนตัว',
    shortLabel: 'ส่วนตัว',
    description: 'เฉพาะเจ้าของบัญชีเท่านั้นที่เปิดดูได้',
  },
  RESTRICTED: {
    thaiLabel: 'เฉพาะบัญชีที่อนุญาต',
    shortLabel: 'บัญชีที่อนุญาต',
    description: 'เปิดดูได้เฉพาะบัญชี Google ที่ระบุอีเมลไว้',
  },
  UNLISTED: {
    thaiLabel: 'เฉพาะผู้มีลิงก์',
    shortLabel: 'เฉพาะผู้มีลิงก์',
    description: 'ซ่อนจากฟีดสาธารณะ เปิดดูได้เฉพาะผู้มีลิงก์หรือรหัสแชร์',
  },
  PUBLIC: {
    thaiLabel: 'สาธารณะ',
    shortLabel: 'สาธารณะ',
    description: 'แสดงในหน้าสำรวจสาธารณะของแอปและเปิดผ่านลิงก์ได้',
  },
};

const SUPPORTED_VIDEO_EXTENSIONS = new Set([
  'mp4',
  'mkv',
  'mov',
  'avi',
  'webm',
  'flv',
  '3gp',
  'm4v',
  'ts',
  'mts',
  'wmv',
  'mpeg',
  'mpg',
]);

export function isSupportedVideoFile(fileName: string, mimeType?: string): boolean {
  if (mimeType && mimeType.trim().toLowerCase().startsWith('video/')) {
    return true;
  }
  const cleanName = fileName.trim();
  const dotIdx = cleanName.lastIndexOf('.');
  if (dotIdx === -1) return false;
  const ext = cleanName.slice(dotIdx + 1).toLowerCase();
  return SUPPORTED_VIDEO_EXTENSIONS.has(ext);
}

export function extractShareCode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (/^streamvault:\/\/watch\//i.test(trimmed)) {
    candidate = trimmed.replace(/^streamvault:\/\/watch\//i, '').split('?')[0].trim();
  } else if (/\/watch\//i.test(trimmed)) {
    const parts = trimmed.split(/\/watch\//i);
    candidate = (parts[1] ?? '').split('?')[0].trim();
  }

  const upper = candidate.toUpperCase();
  return /^SV[A-Z0-9]{6,12}$/.test(upper) ? upper : null;
}

export function generateShareCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `SV${suffix}`;
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasswordSha256(password: string, saltHex: string): Promise<string> {
  const data = new TextEncoder().encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPasswordSha256(
  password: string,
  saltHex: string,
  expectedHashHex: string,
): Promise<boolean> {
  if (!saltHex || !expectedHashHex) return false;
  const computed = await hashPasswordSha256(password, saltHex);
  if (computed.length !== expectedHashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }
  return diff === 0;
}

export function isVideoExpired(video: Pick<VaultVideo, 'expiresAt'>, nowMs = Date.now()): boolean {
  return video.expiresAt !== null && video.expiresAt <= nowMs;
}

export type AccessCheckResult =
  | { allowed: true }
  | { allowed: false; reason: 'REVOKED' | 'EXPIRED' | 'FORBIDDEN' | 'UNVERIFIED_EMAIL' };

export function evaluateVideoAccess(
  video: VaultVideo,
  viewer: UserAccount | null,
  viaShareLink: boolean,
  nowMs = Date.now(),
): AccessCheckResult {
  if (viewer && viewer.uid === video.ownerId) {
    return { allowed: true };
  }

  if (video.linkRevoked) {
    return { allowed: false, reason: 'REVOKED' };
  }

  if (isVideoExpired(video, nowMs)) {
    return { allowed: false, reason: 'EXPIRED' };
  }

  switch (video.accessMode) {
    case 'PUBLIC':
      return { allowed: true };
    case 'UNLISTED':
      return viaShareLink ? { allowed: true } : { allowed: false, reason: 'FORBIDDEN' };
    case 'RESTRICTED': {
      if (!viewer) return { allowed: false, reason: 'FORBIDDEN' };
      if (!viewer.emailVerified) return { allowed: false, reason: 'UNVERIFIED_EMAIL' };
      const normalized = viewer.email.trim().toLowerCase();
      return video.allowedEmails.includes(normalized)
        ? { allowed: true }
        : { allowed: false, reason: 'FORBIDDEN' };
    }
    case 'PRIVATE':
    default:
      return { allowed: false, reason: 'FORBIDDEN' };
  }
}

export function chooseAbrResolution(
  variants: Record<ResolutionKey, VideoVariant>,
  bandwidthKbps: number,
  bufferStarving: boolean,
): ResolutionKey {
  const ready = RESOLUTION_LADDER.filter((r) => variants[r.key]?.ready);
  const candidates = ready.length > 0 ? ready : [RESOLUTION_LADDER[2]];
  const effectiveKbps = bufferStarving ? Math.round(bandwidthKbps * 0.65) : bandwidthKbps;

  if (effectiveKbps >= 8500) {
    return candidates[candidates.length - 1].key;
  }
  if (effectiveKbps >= 4200) {
    const match = [...candidates].reverse().find((r) => r.height <= 720);
    return (match ?? candidates[0]).key;
  }
  if (effectiveKbps >= 2000) {
    const match = [...candidates].reverse().find((r) => r.height <= 480);
    return (match ?? candidates[0]).key;
  }
  return candidates[0].key;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createEmptyVariants(originalSizeBytes: number): Record<ResolutionKey, VideoVariant> {
  return {
    '360p': {
      resolution: '360p',
      label: '360p SD',
      bitrateKbps: 800,
      sizeBytes: Math.round(originalSizeBytes * 0.22),
      ready: false,
    },
    '480p': {
      resolution: '480p',
      label: '480p SD',
      bitrateKbps: 1400,
      sizeBytes: Math.round(originalSizeBytes * 0.38),
      ready: false,
    },
    '720p': {
      resolution: '720p',
      label: '720p HD',
      bitrateKbps: 3200,
      sizeBytes: Math.round(originalSizeBytes * 0.65),
      ready: false,
    },
    '1080p': {
      resolution: '1080p',
      label: '1080p FHD',
      bitrateKbps: 6500,
      sizeBytes: originalSizeBytes,
      ready: false,
    },
  };
}

export function parseRemoteVideoUrl(rawInput: string): ParsedRemoteVideoUrl | null {
  const trimmed = rawInput.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  let withScheme = trimmed;
  if (/^ipfs:\/\//i.test(trimmed)) {
    const cidPath = trimmed.replace(/^ipfs:\/\//i, '').replace(/^\/+/, '');
    if (!cidPath) return null;
    withScheme = `https://ipfs.io/ipfs/${cidPath}`;
  } else if (/^ar:\/\//i.test(trimmed)) {
    const txId = trimmed.replace(/^ar:\/\//i, '').replace(/^\/+/, '');
    if (!txId) return null;
    withScheme = `https://arweave.net/${txId}`;
  } else if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    if (!trimmed.includes('.')) return null;
    withScheme = `https://${trimmed}`;
  }

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }

  const protocol = url.protocol.toLowerCase();
  if (!['http:', 'https:', 'rtsp:', 'rtmp:', 'rtmps:'].includes(protocol)) {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!host || (!host.includes('.') && host !== 'localhost')) {
    return null;
  }

  // Live streaming protocols
  if (protocol === 'rtsp:' || protocol === 'rtmp:' || protocol === 'rtmps:') {
    const seg = url.pathname.split('/').filter(Boolean).pop() ?? host;
    return {
      originalInput: rawInput,
      normalizedUrl: withScheme,
      resolvedUrl: withScheme,
      streamKind: 'LIVE_PROTOCOL',
      providerName: protocol.replace(':', '').toUpperCase(),
      suggestedTitle: seg.replace(/[-_]+/g, ' '),
      suggestedExtension: 'mp4',
      supportsTranscode: false,
    };
  }

  // Google Drive
  if (host.includes('drive.google.com')) {
    const idMatch = url.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
    const fileId = idMatch?.[1] ?? url.searchParams.get('id');
    if (fileId) {
      return {
        originalInput: rawInput,
        normalizedUrl: withScheme,
        resolvedUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        streamKind: 'CLOUD_DRIVE',
        providerName: 'Google Drive',
        suggestedTitle: `Google Drive Video (${fileId.slice(0, 8)})`,
        suggestedExtension: 'mp4',
        supportsTranscode: true,
      };
    }
  }

  // Dropbox
  if (host.includes('dropbox.com')) {
    const directUrl = new URL(withScheme);
    directUrl.hostname = 'dl.dropboxusercontent.com';
    directUrl.searchParams.set('dl', '1');
    const lastSeg = url.pathname.split('/').filter(Boolean).pop() ?? 'Dropbox Video';
    const extMatch = lastSeg.match(/\.([a-zA-Z0-9]{2,5})$/);
    return {
      originalInput: rawInput,
      normalizedUrl: withScheme,
      resolvedUrl: directUrl.toString(),
      streamKind: 'CLOUD_DRIVE',
      providerName: 'Dropbox',
      suggestedTitle: lastSeg.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') || 'Dropbox Video',
      suggestedExtension: extMatch?.[1]?.toLowerCase() ?? 'mp4',
      supportsTranscode: true,
    };
  }

  // OneDrive / SharePoint
  if (host.includes('1drv.ms') || host.includes('onedrive.live.com')) {
    return {
      originalInput: rawInput,
      normalizedUrl: withScheme,
      resolvedUrl: withScheme,
      streamKind: 'CLOUD_DRIVE',
      providerName: 'OneDrive',
      suggestedTitle: 'OneDrive Video',
      suggestedExtension: 'mp4',
      supportsTranscode: true,
    };
  }

  // YouTube
  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let ytId: string | null = null;
    if (host.includes('youtu.be')) {
      ytId = url.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (url.pathname.startsWith('/shorts/')) {
      ytId = url.pathname.split('/')[2] ?? null;
    } else if (url.pathname.startsWith('/embed/')) {
      ytId = url.pathname.split('/')[2] ?? null;
    } else {
      ytId = url.searchParams.get('v');
    }
    if (ytId) {
      return {
        originalInput: rawInput,
        normalizedUrl: withScheme,
        resolvedUrl: withScheme,
        embedUrl: `https://www.youtube.com/embed/${ytId}`,
        streamKind: 'EMBED_PLATFORM',
        providerName: 'YouTube',
        suggestedTitle: `YouTube Video (${ytId})`,
        suggestedExtension: 'mp4',
        supportsTranscode: false,
      };
    }
  }

  // Vimeo
  if (host.includes('vimeo.com')) {
    const vimeoId = url.pathname.split('/').filter(Boolean).find((s) => /^\d+$/.test(s));
    if (vimeoId) {
      return {
        originalInput: rawInput,
        normalizedUrl: withScheme,
        resolvedUrl: withScheme,
        embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
        streamKind: 'EMBED_PLATFORM',
        providerName: 'Vimeo',
        suggestedTitle: `Vimeo Video (${vimeoId})`,
        suggestedExtension: 'mp4',
        supportsTranscode: false,
      };
    }
  }

  const lastSegment = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() ?? '');
  const extMatch = lastSegment.match(/\.([a-zA-Z0-9]{2,5})$/);
  const ext = extMatch?.[1]?.toLowerCase() ?? '';
  const cleanTitle =
    lastSegment.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || `Remote Video (${host})`;

  if (ext === 'm3u8' || url.pathname.toLowerCase().includes('.m3u8')) {
    return {
      originalInput: rawInput,
      normalizedUrl: withScheme,
      resolvedUrl: withScheme,
      streamKind: 'HLS_MANIFEST',
      providerName: 'HLS (.m3u8)',
      suggestedTitle: cleanTitle,
      suggestedExtension: 'm3u8',
      supportsTranscode: false,
    };
  }

  if (ext === 'mpd' || url.pathname.toLowerCase().includes('.mpd')) {
    return {
      originalInput: rawInput,
      normalizedUrl: withScheme,
      resolvedUrl: withScheme,
      streamKind: 'DASH_MANIFEST',
      providerName: 'MPEG-DASH (.mpd)',
      suggestedTitle: cleanTitle,
      suggestedExtension: 'mpd',
      supportsTranscode: false,
    };
  }

  if (ext && SUPPORTED_VIDEO_EXTENSIONS.has(ext)) {
    return {
      originalInput: rawInput,
      normalizedUrl: withScheme,
      resolvedUrl: withScheme,
      streamKind: 'DIRECT_VIDEO',
      providerName: ext.toUpperCase(),
      suggestedTitle: cleanTitle,
      suggestedExtension: ext,
      supportsTranscode: true,
    };
  }

  return {
    originalInput: rawInput,
    normalizedUrl: withScheme,
    resolvedUrl: withScheme,
    streamKind: 'GENERIC_MEDIA_URL',
    providerName: host,
    suggestedTitle: cleanTitle,
    suggestedExtension: 'mp4',
    supportsTranscode: true,
  };
}

export function parseCustomHeadersText(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (key && value) {
      result[key] = value;
    }
  }
  return result;
}

