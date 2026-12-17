import { Lock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { VaultVideo } from '../types/streamvault';

interface PasswordGateModalProps {
  video: VaultVideo;
  errorMessage: string | null;
  onSubmitPassword: (password: string) => void;
  onClose: () => void;
}

export function PasswordGateModal({
  video,
  errorMessage,
  onSubmitPassword,
  onClose,
}: PasswordGateModalProps) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitPassword(password);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#131722] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
            <h2 id="password-gate-title" className="text-base font-bold text-slate-100">
              กรอกรหัสผ่านก่อนรับชม
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างกรอกรหัสผ่าน"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1C2233]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-sm text-slate-300">{video.title}</p>

          <div>
            <label htmlFor="gate-password-input" className="block text-xs font-medium text-slate-400">
              รหัสผ่าน
            </label>
            <input
              id="gate-password-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="กรอกรหัสผ่านที่ได้รับจากเจ้าของวิดีโอ"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-800 bg-[#090B10] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs font-medium text-[#EF4444]">
              {errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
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
              ปลดล็อกวิดีโอ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
