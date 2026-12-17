import { Check, Copy, Download, FileCode2, FolderArchive, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ANDROID_PROJECT_FILES, type AndroidProjectFile } from '../data/androidProjectFiles';
import { formatBytes } from '../utils/streamvault';
import { downloadSingleAndroidFile } from '../utils/zipExporter';

interface CodeExplorerViewProps {
  onDownloadZip: () => void;
  isDownloadingZip: boolean;
}

const CATEGORIES: ReadonlyArray<'ทั้งหมด' | AndroidProjectFile['category']> = [
  'ทั้งหมด',
  'Gradle & Manifest',
  'Domain & Security',
  'Data & WorkManager',
  'Media3 ABR',
  'Compose UI',
  'Firebase Rules & Docs',
];

export function CodeExplorerView({ onDownloadZip, isDownloadingZip }: CodeExplorerViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'ทั้งหมด' | AndroidProjectFile['category']>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    ANDROID_PROJECT_FILES.find((f) => f.name === 'TranscodeVideoWorker.kt')?.path ??
      ANDROID_PROJECT_FILES[0]?.path ??
      '',
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ANDROID_PROJECT_FILES.filter((file) => {
      const catOk = selectedCategory === 'ทั้งหมด' || file.category === selectedCategory;
      const qOk = !q || file.path.toLowerCase().includes(q) || file.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [selectedCategory, searchQuery]);

  const activeFile = useMemo(
    () =>
      ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      ANDROID_PROJECT_FILES[0],
    [selectedPath, filteredFiles],
  );

  const totalSize = useMemo(
    () => ANDROID_PROJECT_FILES.reduce((sum, f) => sum + f.sizeBytes, 0),
    [],
  );

  const handleCopy = async (file: AndroidProjectFile) => {
    await navigator.clipboard.writeText(file.content);
    setCopiedPath(file.path);
    setTimeout(() => setCopiedPath((prev) => (prev === file.path ? null : prev)), 1800);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl [text-wrap:balance]">
            ซอร์สโค้ดโปรเจกต์ Android (StreamVault)
          </h1>
          <p className="text-sm text-slate-400 tabular-nums">
            <span>{ANDROID_PROJECT_FILES.length} ไฟล์สมบูรณ์พร้อมใช้งาน</span>
            <span aria-hidden="true"> · </span>
            <span>ขนาดรวม {formatBytes(totalSize)}</span>
            <span aria-hidden="true"> · </span>
            <span>Kotlin + Jetpack Compose + Media3 + WorkManager + Firestore Rules</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isDownloadingZip}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#090B10] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
        >
          <FolderArchive className="h-4 w-4" aria-hidden="true" />
          <span>{isDownloadingZip ? 'กำลังสร้างไฟล์ ZIP...' : 'ดาวน์โหลดทั้งโปรเจกต์ (.zip)'}</span>
        </button>
      </div>

      {/* Category filter + search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800/80 bg-[#131722] p-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#1C2233] text-[#38BDF8]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="code-search" className="sr-only">
            ค้นหาไฟล์ซอร์สโค้ด
          </label>
          <input
            id="code-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="กรองชื่อไฟล์หรือพาธ..."
            className="h-11 w-full rounded-lg border border-slate-800 bg-[#131722] pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
          />
        </div>
      </div>

      {/* Split File Tree + Code Viewer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <aside
          aria-label="รายการไฟล์โปรเจกต์ Android"
          className="max-h-[620px] overflow-y-auto rounded-xl border border-slate-800/90 bg-[#131722] p-2 lg:col-span-4"
        >
          <ul className="space-y-1">
            {filteredFiles.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <li key={file.path}>
                  <button
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? 'bg-[#1C2233] text-[#38BDF8]'
                        : 'text-slate-300 hover:bg-[#1C2233]/50'
                    }`}
                  >
                    <FileCode2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{file.name}</p>
                      <p className="truncate font-mono text-[11px] text-slate-500">{file.path}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {activeFile && (
          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#131722] lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-semibold text-slate-100">
                  {activeFile.path}
                </p>
                <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                  {activeFile.category} · {activeFile.content.split('\n').length} บรรทัด · {formatBytes(activeFile.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(activeFile)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1C2233]"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                      <span>คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>คัดลอกไฟล์</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => downloadSingleAndroidFile(activeFile)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1C2233] px-3 py-1.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#252D43]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>โหลดไฟล์นี้</span>
                </button>
              </div>
            </div>

            <div className="max-h-[550px] overflow-auto bg-[#090B10] p-4">
              <pre className="font-mono text-xs leading-6 text-slate-200">
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
