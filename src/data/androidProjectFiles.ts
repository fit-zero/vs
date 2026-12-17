export interface AndroidProjectFile {
  path: string;
  name: string;
  category:
    | 'Gradle & Manifest'
    | 'Domain & Security'
    | 'Data & WorkManager'
    | 'Media3 ABR'
    | 'Compose UI'
    | 'Firebase Rules & Docs';
  language: string;
  content: string;
  sizeBytes: number;
}

const rawModules = import.meta.glob('/android-project/StreamVault/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function classifyCategory(path: string): AndroidProjectFile['category'] {
  if (path.includes('firebase/') || path.endsWith('README.md')) {
    return 'Firebase Rules & Docs';
  }
  if (path.includes('/domain/') || path.includes('/security/')) {
    return 'Domain & Security';
  }
  if (path.includes('/data/') || path.includes('TranscodeVideoWorker') || path.includes('StreamVaultApplication')) {
    return 'Data & WorkManager';
  }
  if (path.includes('/media/')) {
    return 'Media3 ABR';
  }
  if (path.includes('/ui/') || path.endsWith('MainActivity.kt')) {
    return 'Compose UI';
  }
  return 'Gradle & Manifest';
}

function detectLanguage(path: string): string {
  if (path.endsWith('.kt')) return 'kotlin';
  if (path.endsWith('.kts')) return 'gradle-kts';
  if (path.endsWith('.toml')) return 'toml';
  if (path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.rules')) return 'firestore-rules';
  if (path.endsWith('.js')) return 'javascript';
  if (path.endsWith('.md')) return 'markdown';
  return 'text';
}

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = Object.entries(rawModules)
  .map(([fullPath, content]) => {
    const cleanPath = fullPath.replace(/^\/android-project\/StreamVault\//, '');
    const name = cleanPath.split('/').pop() ?? cleanPath;
    return {
      path: cleanPath,
      name,
      category: classifyCategory(cleanPath),
      language: detectLanguage(cleanPath),
      content,
      sizeBytes: new TextEncoder().encode(content).length,
    };
  })
  .sort((a, b) => a.path.localeCompare(b.path));
