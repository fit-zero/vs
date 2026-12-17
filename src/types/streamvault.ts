export type AccessMode = 'PRIVATE' | 'RESTRICTED' | 'UNLISTED' | 'PUBLIC';

export type ResolutionKey = '360p' | '480p' | '720p' | '1080p';

export type TranscodeStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'PARTIAL' | 'FAILED';

export interface VideoVariant {
  resolution: ResolutionKey;
  label: string;
  bitrateKbps: number;
  sizeBytes: number;
  ready: boolean;
}

export interface AccessLogEntry {
  id: string;
  eventType: 'STREAM' | 'LINK_OPEN' | 'PASSWORD_FAILED';
  actorEmail: string;
  resolutionPlayed: string;
  timestamp: number;
}

export type RemoteStreamKind =
  | 'DIRECT_VIDEO'
  | 'HLS_MANIFEST'
  | 'DASH_MANIFEST'
  | 'CLOUD_DRIVE'
  | 'EMBED_PLATFORM'
  | 'LIVE_PROTOCOL'
  | 'GENERIC_MEDIA_URL';

export interface ParsedRemoteVideoUrl {
  originalInput: string;
  normalizedUrl: string;
  resolvedUrl: string;
  embedUrl?: string;
  streamKind: RemoteStreamKind;
  providerName: string;
  suggestedTitle: string;
  suggestedExtension: string;
  supportsTranscode: boolean;
}

export interface VaultVideo {
  id: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  title: string;
  originalFileName: string;
  mimeType: string;
  durationSec: number;
  originalSizeBytes: number;
  posterUrl: string;
  playbackObjectUrl?: string;
  remoteSourceUrl?: string;
  remoteResolvedUrl?: string;
  remoteEmbedUrl?: string;
  remoteStreamKind?: RemoteStreamKind;
  remoteProvider?: string;
  remoteHeaders?: Record<string, string>;
  accessMode: AccessMode;
  allowedEmails: string[];
  shareCode: string;
  passwordProtected: boolean;
  passwordSalt: string;
  passwordHash: string;
  expiresAt: number | null;
  linkRevoked: boolean;
  transcodeStatus: TranscodeStatus;
  transcodeProgress: number;
  currentTranscodeLabel: string;
  variants: Record<ResolutionKey, VideoVariant>;
  viewCount: number;
  accessLogs: AccessLogEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface UserAccount {
  uid: string;
  name: string;
  email: string;
  emailVerified: boolean;
}

export interface TranscodeJob {
  id: string;
  videoId: string;
  title: string;
  currentResolution: ResolutionKey;
  stepIndex: number;
  totalSteps: number;
  progress: number;
  cancelled: boolean;
}
