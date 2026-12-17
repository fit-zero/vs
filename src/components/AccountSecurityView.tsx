import { CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react';
import type { UserAccount, VaultVideo } from '../types/streamvault';
import { isVideoExpired } from '../utils/streamvault';

interface AccountSecurityViewProps {
  accounts: UserAccount[];
  currentUser: UserAccount;
  myVideos: VaultVideo[];
  onSwitchAccount: (account: UserAccount) => void;
}

export function AccountSecurityView({
  accounts,
  currentUser,
  myVideos,
  onSwitchAccount,
}: AccountSecurityViewProps) {
  const activeShareCount = myVideos.filter(
    (v) => v.accessMode !== 'PRIVATE' && !v.linkRevoked && !isVideoExpired(v),
  ).length;
  const passwordLockedCount = myVideos.filter((v) => v.passwordProtected).length;

  return (
    <section className="space-y-8">
      <div className="space-y-2 border-b border-slate-800/80 pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl [text-wrap:balance]">
          บัญชีและความปลอดภัย
        </h1>
        <p className="max-w-2xl text-sm text-slate-400">
          ตรวจสอบสถานะลิงก์ที่เปิดใช้งาน การป้องกันด้วยรหัสผ่าน และสลับบัญชีทดสอบเพื่อดูผลลัพธ์สิทธิ์ 4 ระดับ
        </p>
      </div>

      {/* Active Account Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-400">บัญชี Google ที่ใช้งานอยู่</p>
              <h2 className="mt-1 text-xl font-bold text-slate-100">{currentUser.name}</h2>
              <p className="mt-0.5 font-mono text-sm text-[#38BDF8]">{currentUser.email}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>ยืนยันอีเมลแล้ว</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-4">
            <div>
              <p className="text-xs text-slate-400">ลิงก์แชร์ที่ยังเปิดใช้งาน</p>
              <p className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">
                {activeShareCount} รายการ
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">ล็อกรหัสผ่าน (SHA-256)</p>
              <p className="mt-1 text-2xl font-bold text-[#F59E0B] tabular-nums">
                {passwordLockedCount} รายการ
              </p>
            </div>
          </div>
        </div>

        {/* Account Switcher for Testing 4-Tier ACL */}
        <div className="rounded-xl border border-slate-800/90 bg-[#131722] p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              สลับบัญชี Google (ทดสอบสิทธิ์ 4 ระดับ)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              สลับบัญชีเพื่อทดสอบการเข้าถึงวิดีโอแบบ PRIVATE, RESTRICTED, UNLISTED และ PUBLIC
            </p>
          </div>

          <div className="space-y-2">
            {accounts.map((acc) => {
              const selected = acc.uid === currentUser.uid;
              return (
                <button
                  key={acc.uid}
                  type="button"
                  onClick={() => onSwitchAccount(acc)}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                    selected
                      ? 'border-[#38BDF8] bg-[#1C2233]'
                      : 'border-slate-800 bg-[#090B10] hover:border-slate-700'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{acc.name}</p>
                    <p className="font-mono text-xs text-slate-400">{acc.email}</p>
                  </div>
                  {selected ? (
                    <CheckCircle2 className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
                  ) : (
                    <UserCheck className="h-5 w-5 text-slate-500" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
