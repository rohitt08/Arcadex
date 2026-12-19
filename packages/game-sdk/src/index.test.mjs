import test from 'node:test';
import assert from 'node:assert/strict';

// Lightweight URL validation test mirroring @arcadex/game-sdk contract
const ALLOWED = new Set(['https:', 'http:']);
function isValidGameUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    return ALLOWED.has(new URL(trimmed).protocol);
  } catch {
    return false;
  }
}

test('accepts https, http, and safe relative game build URLs', () => {
  assert.equal(isValidGameUrl('https://cdn.arcadex.example.com/games/orb-hop/index.html'), true);
  assert.equal(isValidGameUrl('http://localhost:8080/game/index.html'), true);
  assert.equal(isValidGameUrl('/builds/orb-hop/index.html'), true);
});

test('rejects dangerous or malformed URLs', () => {
  assert.equal(isValidGameUrl(''), false);
  assert.equal(isValidGameUrl('javascript:alert(1)'), false);
  assert.equal(isValidGameUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidGameUrl('//evil.example.com/game'), false);
});
