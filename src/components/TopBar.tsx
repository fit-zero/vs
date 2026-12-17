import { Download, Menu, X } from 'lucide-react';
import { useState } from 'react';

export type ActiveTab = 'vault' | 'explore' | 'code' | 'account';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onDownloadZip: () => void;
  isDownloadingZip: boolean;
}

const NAV_ITEMS: ReadonlyArray<{ id: ActiveTab; label: string }> = [
  { id: 'vault', label: 'คลังวิดีโอ' },
  { id: 'explore', label: 'สำรวจและแชร์' },
  { id: 'code', label: 'โค้ดโปรเจกต์' },
  { id: 'account', label: 'บัญชี' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onDownloadZip,
  isDownloadingZip,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090B10]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('vault')}
          className="whitespace-nowrap shrink-0 text-left text-lg font-bold tracking-tight text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
        >
          StreamVault
        </button>

        {/* Zone 2: Single-line Navigation Links */}
        <nav aria-label="เมนูหลัก" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 border-b-2 py-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                  active
                    ? 'border-[#38BDF8] text-[#38BDF8]'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={isDownloadingZip}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#090B10] transition-colors duration-150 hover:bg-[#7DD3FC] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isDownloadingZip ? 'กำลังบีบอัด...' : 'ดาวน์โหลดโค้ด .zip'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-300 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="เมนูมือถือ"
          className="border-t border-slate-800/80 bg-[#090B10] px-4 py-2 md:hidden"
        >
          <div className="flex flex-wrap gap-2">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`min-h-[44px] whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#1C2233] text-[#38BDF8]'
                      : 'text-slate-300 hover:bg-[#131722]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
