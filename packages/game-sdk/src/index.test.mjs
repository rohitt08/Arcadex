import test from 'node:test';
import assert from 'node:assert/strict';

const ARCADEX_MESSAGE_CHANNEL = 'arcadex.game.v1';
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

function isGameToHostMessage(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (payload.channel !== ARCADEX_MESSAGE_CHANNEL) return false;
  if (typeof payload.type !== 'string') return false;

  switch (payload.type) {
    case 'GAME_READY':
    case 'GAME_STARTED':
    case 'GAME_PAUSED':
    case 'GAME_RESUMED':
    case 'LEVEL_COMPLETED':
    case 'GAME_OVER':
      return true;
    case 'SCORE_SUBMIT':
      return typeof payload.score === 'number' && Number.isFinite(payload.score) && payload.score >= 0;
    case 'AD_REQUEST':
      return payload.format === 'rewarded' || payload.format === 'interstitial';
    case 'MUTE_CHANGED':
      return typeof payload.muted === 'boolean';
    default:
      return false;
  }
}

test('accepts https, http, and safe relative game build URLs', () => {
  assert.equal(isValidGameUrl('https://cdn.arcadex.example.com/games/orb-hop/index.html'), true);
  assert.equal(isValidGameUrl('http://localhost:8080/game/index.html'), true);
  assert.equal(isValidGameUrl('/play/games/orb-hop/v1/index.html'), true);
});

test('rejects dangerous or malformed URLs', () => {
  assert.equal(isValidGameUrl(''), false);
  assert.equal(isValidGameUrl('javascript:alert(1)'), false);
  assert.equal(isValidGameUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidGameUrl('//evil.example.com/game'), false);
});

test('validates game-to-host SDK messages including AdManager requests and scores', () => {
  assert.equal(
    isGameToHostMessage({ channel: ARCADEX_MESSAGE_CHANNEL, type: 'AD_REQUEST', format: 'rewarded' }),
    true,
  );
  assert.equal(
    isGameToHostMessage({ channel: ARCADEX_MESSAGE_CHANNEL, type: 'AD_REQUEST', format: 'popup' }),
    false,
  );
  assert.equal(
    isGameToHostMessage({ channel: ARCADEX_MESSAGE_CHANNEL, type: 'SCORE_SUBMIT', score: 1200 }),
    true,
  );
  assert.equal(
    isGameToHostMessage({ channel: ARCADEX_MESSAGE_CHANNEL, type: 'SCORE_SUBMIT', score: -5 }),
    false,
  );
});
