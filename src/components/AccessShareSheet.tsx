import { Check, Copy, Lock, ShieldAlert, Trash2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import type { AccessMode, VaultVideo } from '../types/streamvault';
import { ACCESS_MODE_META } from '../utils/streamvault';

interface AccessShareSheetProps {
  video: VaultVideo;
  onClose: () => void;
  onSaveSettings: (payload: {
    videoId: string;
    accessMode: AccessMode;
    allowedEmails: string[];
    passwordProtected: boolean;
    newPassword: string;
    expiresAt: number | null;
  }) => Promise<void>;
  onRevokeLink: (videoId: string) => void;
}

const EXPIRY_OPTIONS: ReadonlyArray<{ hours: number | null; label: string }> = [
  { hours: null, label: 'ไม่หมดอายุ' },
  { hours: 1, label: '1 ชั่วโมง' },
  { hours: 24, label: '24 ชั่วโมง' },
  { hours: 168, label: '7 วัน' },
  { hours: 720, label: '30 วัน' },
];

export function AccessShareSheet({
  video,
  onClose,
  onSaveSettings,
  onRevokeLink,
}: AccessShareSheetProps) {
  const [accessMode, setAccessMode] = useState<AccessMode>(video.accessMode);
  const [allowedEmails, setAllowedEmails] = useState<string[]>(video.allowedEmails);
  const [emailInput, setEmailInput] = useState('');
  const [passwordProtected, setPasswordProtected] = useState(video.passwordProtected);
  const [newPassword, setNewPassword] = useState('');
  const [expiryHours, setExpiryHours] = useState<number | null>(null);
  const [customDatetime, setCustomDatetime] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const shareUrl = `streamvault://watch/${video.shareCode}`;

  const handleAddEmail = () => {
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setFormError('กรุณากรอกอีเมล Google ให้ถูกต้อง');
      return;
    }
    if (allowedEmails.length >= 20) {
      setFormError('เพิ่มอีเมลได้สูงสุด 20 บัญชี');
      return;
    }
    if (!allowedEmails.includes(clean)) {
      setAllowedEmails((prev) => [...prev, clean]);
    }
    setEmailInput('');
    setFormError(null);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleSave = async () => {
    if (passwordProtected && !video.passwordHash && !newPassword.trim()) {
      setFormError('กรุณาตั้งรหัสผ่านก่อนบันทึก');
      return;
    }

    let expiresAt: number | null = video.expiresAt;
    if (customDatetime) {
      const parsed = new Date(customDatetime).getTime();
      if (Number.isNaN(parsed) || parsed <= Date.now()) {
        setFormError('กรุณาเลือกวันและเวลาหมดอายุในอนาคต');
        return;
      }
      expiresAt = parsed;
    } else if (expiryHours !== null) {
      expiresAt = Date.now() + expiryHours * 3_600_000;
    } else if (expiryHours === null && !customDatetime) {
      expiresAt = null;
    }

    setIsSaving(true);
    setFormError(null);
    await onSaveSettings({
      videoId: video.id,
      accessMode,
      allowedEmails,
      passwordProtected,
      newPassword: newPassword.trim(),
      expiresAt,
    });
    setIsSaving(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-800 bg-[#131722] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <div className="min-w-0">
            <h2 id="share-sheet-title" className="text-lg font-bold text-slate-100">
              จัดการสิทธิ์และแชร์ลิงก์
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">{video.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างจัดการสิทธิ์"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1C2233] hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Share URL Box */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#090B10] p-3">
          <span className="truncate font-mono text-xs text-[#38BDF8]">{shareUrl}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1C2233] px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-[#252D43]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                <span>คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>คัดลอกลิงก์</span>
              </>
            )}
          </button>
        </div>

        {/* 4-Tier Visibility Selector */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-slate-300">ระดับสิทธิ์การมองเห็น (4 ระดับ)</legend>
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

        {/* Allowed Google Emails for RESTRICTED */}
        {accessMode === 'RESTRICTED' && (
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#090B10] p-4">
            <label htmlFor="allow-email-input" className="block text-xs font-medium text-slate-300">
              บัญชี Google ที่ได้รับอนุญาต ({allowedEmails.length}/20)
            </label>
            <div className="flex gap-2">
              <input
                id="allow-email-input"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="example@gmail.com"
                className="h-10 flex-1 rounded-lg border border-slate-800 bg-[#131722] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddEmail}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1C2233] px-3 text-xs font-medium text-[#38BDF8] hover:bg-[#252D43]"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>เพิ่มอีเมล</span>
              </button>
            </div>
            {allowedEmails.length > 0 && (
              <ul className="space-y-1 pt-1">
                {allowedEmails.map((em) => (
                  <li
                    key={em}
                    className="flex items-center justify-between rounded-lg bg-[#131722] px-3 py-1.5 text-xs text-slate-200"
                  >
                    <span className="font-mono">{em}</span>
                    <button
                      type="button"
                      onClick={() => setAllowedEmails((prev) => prev.filter((x) => x !== em))}
                      aria-label={`ลบอีเมล ${em}`}
                      className="text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Password Protection (SHA-256 + Salt) */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#090B10] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-200">
              <Lock className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>ตั้งรหัสผ่านก่อนดู (SHA-256 + Salt)</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={passwordProtected}
              aria-label="เปิดใช้งานรหัสผ่านก่อนดู"
              onClick={() => setPasswordProtected((v) => !v)}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                passwordProtected ? 'bg-[#38BDF8]' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  passwordProtected ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {passwordProtected && (
            <div>
              <label htmlFor="share-password-input" className="sr-only">
                รหัสผ่านสำหรับลิงก์แชร์
              </label>
              <input
                id="share-password-input"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={
                  video.passwordHash
                    ? 'กรอกรหัสผ่านใหม่ (เว้นว่างเพื่อใช้รหัสเดิม)'
                    : 'ตั้งรหัสผ่านสำหรับผู้รับชม...'
                }
                className="h-10 w-full rounded-lg border border-slate-800 bg-[#131722] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Expiry Selector */}
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-slate-300">วันและเวลาหมดอายุของลิงก์</p>
          <div className="flex flex-wrap gap-1.5">
            {EXPIRY_OPTIONS.map((opt) => {
              const selected = !customDatetime && expiryHours === opt.hours;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setCustomDatetime('');
                    setExpiryHours(opt.hours);
                  }}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-[#38BDF8] text-[#090B10]'
                      : 'bg-[#090B10] border border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div>
            <label htmlFor="custom-expiry-datetime" className="block text-[11px] text-slate-400">
              หรือเลือกวันเวลาหมดอายุเอง
            </label>
            <input
              id="custom-expiry-datetime"
              type="datetime-local"
              value={customDatetime}
              onChange={(e) => setCustomDatetime(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-800 bg-[#090B10] px-3 text-xs text-slate-100 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        {/* Access Logs */}
        {video.accessLogs.length > 0 && (
          <div className="space-y-2 border-t border-slate-800/80 pt-3">
            <p className="text-xs font-medium text-slate-300">ประวัติการเข้าชมล่าสุด</p>
            <ul className="space-y-1">
              {video.accessLogs.slice(0, 4).map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between rounded-lg bg-[#090B10] px-3 py-2 text-[11px] text-slate-400 tabular-nums"
                >
                  <span>
                    {log.eventType} · {log.actorEmail}
                  </span>
                  <span className="font-mono text-slate-300">{log.resolutionPlayed}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {formError && (
          <p role="alert" className="text-xs font-medium text-[#EF4444]">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={() => {
              onRevokeLink(video.id);
              onClose();
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#EF4444]/50 px-4 py-2 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/10"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>เพิกถอนลิงก์ทันที</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-[#1C2233]"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="min-h-[42px] rounded-lg bg-[#38BDF8] px-5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#7DD3FC] disabled:opacity-60"
            >
              {isSaving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
