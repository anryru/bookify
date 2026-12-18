import path from 'path';

const ALLOWED_LYRICS_EXTENSIONS = new Set(['.json', '.lrc', '.txt']);

function isPathInside(directory: string, target: string): boolean {
  const base = path.resolve(directory);
  const resolved = path.resolve(target);
  const relative = process.platform === 'win32'
    ? path.relative(base.toLowerCase(), resolved.toLowerCase())
    : path.relative(base, resolved);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function resolveAllowedLyricsPath(baseDir: string, filePath: string): string | null {
  if (!baseDir || !filePath) return null;
  if (!isPathInside(baseDir, filePath)) return null;

  const resolved = path.resolve(filePath);
  if (!ALLOWED_LYRICS_EXTENSIONS.has(path.extname(resolved).toLowerCase())) return null;
  return resolved;
}

export function isAllowedLyricsDirectory(baseDir: string, directory: string): boolean {
  if (!baseDir || !directory) return false;
  const base = path.resolve(baseDir);
  const resolved = path.resolve(directory);
  return process.platform === 'win32'
    ? base.toLowerCase() === resolved.toLowerCase()
    : base === resolved;
}

export function isSafeLyricsFilename(filename: string): boolean {
  if (!filename || path.basename(filename) !== filename) return false;
  if (filename.includes('..') || /[\\/]/.test(filename)) return false;
  return ALLOWED_LYRICS_EXTENSIONS.has(path.extname(filename).toLowerCase());
}

export function isSafeLibraryItemId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,200}$/.test(value);
}
