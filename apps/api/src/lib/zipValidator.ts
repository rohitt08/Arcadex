import { unzipSync } from 'fflate';
import { sha256Hex } from './http';

export interface ValidatedZipEntry {
  path: string;
  data: Uint8Array;
  mimeType: string;
  sizeBytes: number;
}

export interface ZipValidationResult {
  ok: boolean;
  error?: string;
  entryFile: string;
  files: ValidatedZipEntry[];
  fileCount: number;
  totalBytes: number;
  checksumSha256: string;
}

export const MAX_ZIP_BYTES = 50 * 1024 * 1024; // 50 MB compressed
export const MAX_EXTRACTED_BYTES = 120 * 1024 * 1024; // 120 MB uncompressed
export const MAX_ZIP_FILES = 600;

const BLOCKED_EXTENSIONS = new Set([
  'php',
  'phtml',
  'jsp',
  'asp',
  'aspx',
  'exe',
  'dll',
  'bat',
  'cmd',
  'sh',
  'bash',
  'ps1',
  'msi',
  'cgi',
  'pl',
  'rb',
  'py',
  'jar',
  'com',
  'vbs',
]);

const MIME_MAP: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  mjs: 'application/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  wasm: 'application/wasm',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  ico: 'image/x-icon',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  webm: 'video/webm',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  data: 'application/octet-stream',
  pck: 'application/octet-stream',
  bin: 'application/octet-stream',
  atlas: 'text/plain; charset=utf-8',
  glsl: 'text/plain; charset=utf-8',
  vert: 'text/plain; charset=utf-8',
  frag: 'text/plain; charset=utf-8',
};

export function inferMimeType(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
  return MIME_MAP[ext] ?? 'application/octet-stream';
}

export function normalizeEntryPath(rawPath: string): string | null {
  if (!rawPath || rawPath.includes('\0')) return null;
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.startsWith('__MACOSX/')) return null;

  const segments = cleaned.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') {
      return null;
    }
  }
  return segments.join('/');
}

/**
 * Validates and extracts an uploaded HTML5 game ZIP archive in memory.
 * - Verifies PK magic header & size bounds
 * - Blocks zip-slip traversal & server-side executable extensions
 * - Strips a single top-level wrapper folder automatically when present
 * - Verifies the configured entry HTML file exists
 */
export async function validateAndExtractGameZip(
  zipBytes: Uint8Array,
  requestedEntryFile = 'index.html',
): Promise<ZipValidationResult> {
  const safeEntry = normalizeEntryPath(requestedEntryFile) ?? 'index.html';

  if (zipBytes.byteLength < 4 || zipBytes.byteLength > MAX_ZIP_BYTES) {
    return {
      ok: false,
      error: `ZIP package must be between 4 bytes and ${Math.round(MAX_ZIP_BYTES / 1024 / 1024)} MB.`,
      entryFile: safeEntry,
      files: [],
      fileCount: 0,
      totalBytes: 0,
      checksumSha256: '',
    };
  }

  // PK\x03\x04 or empty archive PK\x05\x06
  if (zipBytes[0] !== 0x50 || zipBytes[1] !== 0x4b) {
    return {
      ok: false,
      error: 'Invalid ZIP signature. Upload a standard .zip archive.',
      entryFile: safeEntry,
      files: [],
      fileCount: 0,
      totalBytes: 0,
      checksumSha256: '',
    };
  }

  let extracted: Record<string, Uint8Array>;
  try {
    extracted = unzipSync(zipBytes);
  } catch {
    return {
      ok: false,
      error: 'Malformed or corrupted ZIP archive.',
      entryFile: safeEntry,
      files: [],
      fileCount: 0,
      totalBytes: 0,
      checksumSha256: '',
    };
  }

  const rawEntries = Object.entries(extracted).filter(([name]) => !name.endsWith('/'));
  if (rawEntries.length === 0) {
    return {
      ok: false,
      error: 'ZIP archive contains no files.',
      entryFile: safeEntry,
      files: [],
      fileCount: 0,
      totalBytes: 0,
      checksumSha256: '',
    };
  }

  if (rawEntries.length > MAX_ZIP_FILES) {
    return {
      ok: false,
      error: `ZIP archive exceeds maximum ${MAX_ZIP_FILES} files.`,
      entryFile: safeEntry,
      files: [],
      fileCount: 0,
      totalBytes: 0,
      checksumSha256: '',
    };
  }

  const normalizedList: Array<{ path: string; data: Uint8Array }> = [];
  let totalBytes = 0;

  for (const [rawName, data] of rawEntries) {
    if (rawName.startsWith('__MACOSX/') || rawName.endsWith('/.DS_Store')) continue;
    const norm = normalizeEntryPath(rawName);
    if (!norm) {
      return {
        ok: false,
        error: `Unsafe file path detected in archive: ${rawName}`,
        entryFile: safeEntry,
        files: [],
        fileCount: 0,
        totalBytes: 0,
        checksumSha256: '',
      };
    }

    const ext = norm.split('.').pop()?.toLowerCase() ?? '';
    if (BLOCKED_EXTENSIONS.has(ext)) {
      return {
        ok: false,
        error: `Disallowed file type (.${ext}) found in package: ${norm}`,
        entryFile: safeEntry,
        files: [],
        fileCount: 0,
        totalBytes: 0,
        checksumSha256: '',
      };
    }

    totalBytes += data.byteLength;
    if (totalBytes > MAX_EXTRACTED_BYTES) {
      return {
        ok: false,
        error: `Uncompressed archive exceeds ${Math.round(MAX_EXTRACTED_BYTES / 1024 / 1024)} MB limit.`,
        entryFile: safeEntry,
        files: [],
        fileCount: 0,
        totalBytes: 0,
        checksumSha256: '',
      };
    }

    normalizedList.push({ path: norm, data });
  }

  // Strip shared single root directory if entry file is inside it (common with GitHub/zip exports)
  const hasDirectEntry = normalizedList.some((f) => f.path === safeEntry);
  let filesToServe = normalizedList;
  if (!hasDirectEntry && normalizedList.length > 0) {
    const firstRoot = normalizedList[0].path.split('/')[0];
    const allShareRoot = normalizedList.every((f) => f.path.startsWith(`${firstRoot}/`));
    if (allShareRoot) {
      const stripped = normalizedList.map((f) => ({
        path: f.path.slice(firstRoot.length + 1),
        data: f.data,
      }));
      if (stripped.some((f) => f.path === safeEntry)) {
        filesToServe = stripped;
      }
    }
  }

  const entryExists = filesToServe.some((f) => f.path === safeEntry);
  if (!entryExists) {
    return {
      ok: false,
      error: `Configured entry file "${safeEntry}" was not found in the ZIP archive.`,
      entryFile: safeEntry,
      files: [],
      fileCount: 0,
      totalBytes: 0,
      checksumSha256: '',
    };
  }

  const checksumSha256 = await sha256Hex(zipBytes);
  const validatedFiles: ValidatedZipEntry[] = filesToServe.map((f) => ({
    path: f.path,
    data: f.data,
    mimeType: inferMimeType(f.path),
    sizeBytes: f.data.byteLength,
  }));

  return {
    ok: true,
    entryFile: safeEntry,
    files: validatedFiles,
    fileCount: validatedFiles.length,
    totalBytes,
    checksumSha256,
  };
}
