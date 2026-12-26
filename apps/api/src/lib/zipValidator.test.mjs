import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, unzipSync, strToU8 } from 'fflate';

function normalizeEntryPath(rawPath) {
  if (!rawPath || rawPath.includes('\0')) return null;
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.startsWith('__MACOSX/')) return null;
  const segments = cleaned.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return null;
  }
  return segments.join('/');
}

const BLOCKED_EXTENSIONS = new Set(['php', 'exe', 'sh', 'bat', 'dll']);

function validateArchive(zipBytes, entryFile = 'index.html') {
  if (zipBytes[0] !== 0x50 || zipBytes[1] !== 0x4b) {
    return { ok: false, error: 'Invalid ZIP signature' };
  }
  const entries = unzipSync(zipBytes);
  const list = [];
  for (const [name, data] of Object.entries(entries)) {
    const norm = normalizeEntryPath(name);
    if (!norm) return { ok: false, error: `Unsafe path: ${name}` };
    const ext = norm.split('.').pop()?.toLowerCase() ?? '';
    if (BLOCKED_EXTENSIONS.has(ext)) return { ok: false, error: `Blocked extension: .${ext}` };
    list.push({ path: norm, data });
  }
  let files = list;
  if (!list.some((f) => f.path === entryFile) && list.length > 0) {
    const root = list[0].path.split('/')[0];
    if (list.every((f) => f.path.startsWith(`${root}/`))) {
      const stripped = list.map((f) => ({ path: f.path.slice(root.length + 1), data: f.data }));
      if (stripped.some((f) => f.path === entryFile)) files = stripped;
    }
  }
  if (!files.some((f) => f.path === entryFile)) {
    return { ok: false, error: 'Missing entry file' };
  }
  return { ok: true, files };
}

test('extracts valid HTML5 ZIP and strips single wrapper directory', () => {
  const bytes = zipSync({
    'my-game/index.html': strToU8('<!doctype html><html><body>OK</body></html>'),
    'my-game/main.js': strToU8('console.log("hi");'),
  });
  const res = validateArchive(bytes, 'index.html');
  assert.equal(res.ok, true);
  assert.equal(res.files.some((f) => f.path === 'index.html'), true);
});

test('rejects path traversal (zip-slip) entries', () => {
  const bytes = zipSync({
    'index.html': strToU8('<html></html>'),
    '../../etc/passwd': strToU8('bad'),
  });
  const res = validateArchive(bytes, 'index.html');
  assert.equal(res.ok, false);
  assert.match(res.error, /Unsafe path/);
});

test('rejects disallowed server-side or executable files', () => {
  const bytes = zipSync({
    'index.html': strToU8('<html></html>'),
    'shell.php': strToU8('<?php echo 1; ?>'),
  });
  const res = validateArchive(bytes, 'index.html');
  assert.equal(res.ok, false);
  assert.match(res.error, /Blocked extension/);
});

test('rejects ZIP missing configured entry file', () => {
  const bytes = zipSync({ 'game.js': strToU8('console.log(1);') });
  const res = validateArchive(bytes, 'index.html');
  assert.equal(res.ok, false);
  assert.match(res.error, /Missing entry file/);
});

test('rejects non-ZIP binary payloads', () => {
  const res = validateArchive(strToU8('not-a-zip'), 'index.html');
  assert.equal(res.ok, false);
});
