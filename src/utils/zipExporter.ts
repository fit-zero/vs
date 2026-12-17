import JSZip from 'jszip';
import { ANDROID_PROJECT_FILES, type AndroidProjectFile } from '../data/androidProjectFiles';

export async function downloadAndroidProjectZip(): Promise<number> {
  const zip = new JSZip();
  const root = zip.folder('StreamVault-Android');
  if (!root) {
    throw new Error('ไม่สามารถสร้างโครงสร้างไฟล์ ZIP ได้');
  }

  for (const file of ANDROID_PROJECT_FILES) {
    root.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  triggerBlobDownload(blob, 'StreamVault-Android-Complete.zip');
  return ANDROID_PROJECT_FILES.length;
}

export function downloadSingleAndroidFile(file: AndroidProjectFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, file.name);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
