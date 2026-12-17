import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseAbrResolution,
  createEmptyVariants,
  evaluateVideoAccess,
  extractShareCode,
  generateSaltHex,
  hashPasswordSha256,
  isSupportedVideoFile,
  parseCustomHeadersText,
  parseRemoteVideoUrl,
  verifyPasswordSha256,
} from './streamvault';
import type { UserAccount, VaultVideo } from '../types/streamvault';

function makeVideo(overrides: Partial<VaultVideo> = {}): VaultVideo {
  const variants = createEmptyVariants(50_000_000);
  variants['360p'].ready = true;
  variants['480p'].ready = true;
  variants['720p'].ready = true;
  variants['1080p'].ready = true;

  return {
    id: 'vid_1',
    ownerId: 'owner_1',
    ownerEmail: 'owner@example.com',
    ownerName: 'Owner',
    title: 'Sample Cinema',
    originalFileName: 'sample.mp4',
    mimeType: 'video/mp4',
    durationSec: 120,
    originalSizeBytes: 50_000_000,
    posterUrl: '/poster.jpg',
    accessMode: 'PRIVATE',
    allowedEmails: [],
    shareCode: 'SVAB12CD34',
    passwordProtected: false,
    passwordSalt: '',
    passwordHash: '',
    expiresAt: null,
    linkRevoked: false,
    transcodeStatus: 'COMPLETED',
    transcodeProgress: 100,
    currentTranscodeLabel: 'ครบ 4 ระดับ',
    variants,
    viewCount: 0,
    accessLogs: [],
    createdAt: 1_000_000,
    updatedAt: 1_000_000,
    ...overrides,
  };
}

test('video-only validation accepts all video formats and rejects non-videos', () => {
  assert.equal(isSupportedVideoFile('clip.mp4', 'video/mp4'), true);
  assert.equal(isSupportedVideoFile('movie.mkv', ''), true);
  assert.equal(isSupportedVideoFile('raw.MOV', 'application/octet-stream'), true);
  assert.equal(isSupportedVideoFile('stream.ts', ''), true);
  assert.equal(isSupportedVideoFile('document.pdf', 'application/pdf'), false);
  assert.equal(isSupportedVideoFile('photo.jpg', 'image/jpeg'), false);
  assert.equal(isSupportedVideoFile('archive.zip', 'application/zip'), false);
});

test('share code parser handles deep links, URLs, and raw SV codes', () => {
  assert.equal(extractShareCode('streamvault://watch/sv9k2m8p4q'), 'SV9K2M8P4Q');
  assert.equal(extractShareCode('https://streamvault.app/watch/SV88AABB?src=copy'), 'SV88AABB');
  assert.equal(extractShareCode('  sv123456  '), 'SV123456');
  assert.equal(extractShareCode('invalid-code'), null);
  assert.equal(extractShareCode(''), null);
});

test('salted SHA-256 password hashing verifies matching password and rejects mismatch', async () => {
  const salt = generateSaltHex();
  const hash = await hashPasswordSha256('Cinema2026!', salt);
  assert.equal(await verifyPasswordSha256('Cinema2026!', salt, hash), true);
  assert.equal(await verifyPasswordSha256('WrongPass', salt, hash), false);
});

test('4-tier ACL enforces PRIVATE, RESTRICTED, UNLISTED, PUBLIC, expiry, and revoke', () => {
  const owner: UserAccount = { uid: 'owner_1', name: 'Owner', email: 'owner@example.com', emailVerified: true };
  const friend: UserAccount = { uid: 'user_2', name: 'Friend', email: 'friend@example.com', emailVerified: true };
  const unverified: UserAccount = { uid: 'user_3', name: 'Unverified', email: 'friend@example.com', emailVerified: false };
  const stranger: UserAccount = { uid: 'user_4', name: 'Stranger', email: 'stranger@example.com', emailVerified: true };

  const priv = makeVideo({ accessMode: 'PRIVATE' });
  assert.deepEqual(evaluateVideoAccess(priv, owner, false, 2_000), { allowed: true });
  assert.deepEqual(evaluateVideoAccess(priv, stranger, true, 2_000), { allowed: false, reason: 'FORBIDDEN' });

  const restricted = makeVideo({ accessMode: 'RESTRICTED', allowedEmails: ['friend@example.com'] });
  assert.deepEqual(evaluateVideoAccess(restricted, friend, false, 2_000), { allowed: true });
  assert.deepEqual(evaluateVideoAccess(restricted, unverified, false, 2_000), { allowed: false, reason: 'UNVERIFIED_EMAIL' });
  assert.deepEqual(evaluateVideoAccess(restricted, stranger, true, 2_000), { allowed: false, reason: 'FORBIDDEN' });

  const unlisted = makeVideo({ accessMode: 'UNLISTED' });
  assert.deepEqual(evaluateVideoAccess(unlisted, stranger, false, 2_000), { allowed: false, reason: 'FORBIDDEN' });
  assert.deepEqual(evaluateVideoAccess(unlisted, stranger, true, 2_000), { allowed: true });

  const expired = makeVideo({ accessMode: 'PUBLIC', expiresAt: 1_500 });
  assert.deepEqual(evaluateVideoAccess(expired, stranger, true, 2_000), { allowed: false, reason: 'EXPIRED' });

  const revoked = makeVideo({ accessMode: 'PUBLIC', linkRevoked: true });
  assert.deepEqual(evaluateVideoAccess(revoked, stranger, true, 2_000), { allowed: false, reason: 'REVOKED' });
});

test('ABR controller adapts resolution to bandwidth and buffer starvation', () => {
  const variants = createEmptyVariants(60_000_000);
  variants['360p'].ready = true;
  variants['480p'].ready = true;
  variants['720p'].ready = true;
  variants['1080p'].ready = true;

  assert.equal(chooseAbrResolution(variants, 12_000, false), '1080p');
  assert.equal(chooseAbrResolution(variants, 5_000, false), '720p');
  assert.equal(chooseAbrResolution(variants, 2_500, false), '480p');
  assert.equal(chooseAbrResolution(variants, 1_100, false), '360p');
  // Buffer starvation drops 5,000 kbps effective -> 3,250 kbps -> 480p
  assert.equal(chooseAbrResolution(variants, 5_000, true), '480p');
});

test('remote URL parser supports direct videos, schemeless, HLS/DASH, Drive, Dropbox, YouTube, Vimeo, IPFS, and RTSP', () => {
  const direct = parseRemoteVideoUrl('cdn.example.com/reels/night_run.mkv?token=xyz');
  assert.ok(direct);
  assert.equal(direct.normalizedUrl, 'https://cdn.example.com/reels/night_run.mkv?token=xyz');
  assert.equal(direct.streamKind, 'DIRECT_VIDEO');
  assert.equal(direct.suggestedExtension, 'mkv');
  assert.equal(direct.supportsTranscode, true);

  const hls = parseRemoteVideoUrl('https://stream.mux.com/abc123/master.m3u8');
  assert.equal(hls?.streamKind, 'HLS_MANIFEST');
  assert.equal(hls?.supportsTranscode, false);

  const dash = parseRemoteVideoUrl('https://cdn.example.com/vod/manifest.mpd');
  assert.equal(dash?.streamKind, 'DASH_MANIFEST');

  const drive = parseRemoteVideoUrl('https://drive.google.com/file/d/1AbCdEfGhIjK99/view?usp=sharing');
  assert.equal(drive?.streamKind, 'CLOUD_DRIVE');
  assert.equal(drive?.providerName, 'Google Drive');
  assert.equal(drive?.resolvedUrl, 'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjK99');

  const dropbox = parseRemoteVideoUrl('https://www.dropbox.com/s/xyz999/master_cut.mov?dl=0');
  assert.equal(dropbox?.providerName, 'Dropbox');
  assert.ok(dropbox?.resolvedUrl.includes('dl=1'));

  const yt = parseRemoteVideoUrl('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(yt?.streamKind, 'EMBED_PLATFORM');
  assert.equal(yt?.embedUrl, 'https://www.youtube.com/embed/dQw4w9WgXcQ');

  const vimeo = parseRemoteVideoUrl('https://vimeo.com/76979871');
  assert.equal(vimeo?.embedUrl, 'https://player.vimeo.com/video/76979871');

  const ipfs = parseRemoteVideoUrl('ipfs://QmHash123/film.mp4');
  assert.equal(ipfs?.normalizedUrl, 'https://ipfs.io/ipfs/QmHash123/film.mp4');

  const rtsp = parseRemoteVideoUrl('rtsp://cam.example.com:554/live/stage1');
  assert.equal(rtsp?.streamKind, 'LIVE_PROTOCOL');

  assert.equal(parseRemoteVideoUrl('not a valid url'), null);
  assert.equal(parseRemoteVideoUrl(''), null);

  assert.deepEqual(parseCustomHeadersText('Referer: https://studio.example.com\nAuthorization: Bearer tok_123'), {
    Referer: 'https://studio.example.com',
    Authorization: 'Bearer tok_123',
  });
});
