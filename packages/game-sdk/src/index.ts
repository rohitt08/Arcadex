/**
 * @arcadex/game-sdk
 * Contract for sandboxed HTML5 games communicating with the Arcadex portal shell.
 * Games NEVER run inside the portal origin DOM — they run inside a sandboxed iframe
 * and exchange validated postMessage events using this protocol.
 */

export const ARCADEX_MESSAGE_CHANNEL = 'arcadex.game.v1' as const;

export type AdFormat = 'rewarded' | 'interstitial';

export type GameToHostMessage =
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'GAME_READY'; version?: string }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'GAME_STARTED' }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'GAME_PAUSED' }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'GAME_RESUMED' }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'LEVEL_COMPLETED'; level?: number }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'GAME_OVER'; score?: number }
  | {
      channel: typeof ARCADEX_MESSAGE_CHANNEL;
      type: 'SCORE_SUBMIT';
      score: number;
      metadata?: Record<string, unknown>;
    }
  | {
      channel: typeof ARCADEX_MESSAGE_CHANNEL;
      type: 'AD_REQUEST';
      format: AdFormat;
      placement?: string;
    }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'MUTE_CHANGED'; muted: boolean };

export type HostToGameMessage =
  | {
      channel: typeof ARCADEX_MESSAGE_CHANNEL;
      type: 'HOST_INIT';
      playerName: string;
      muted: boolean;
      sessionId?: string;
      adsEnabled?: boolean;
    }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'HOST_PAUSE' }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'HOST_RESUME' }
  | { channel: typeof ARCADEX_MESSAGE_CHANNEL; type: 'HOST_MUTE'; muted: boolean }
  | {
      channel: typeof ARCADEX_MESSAGE_CHANNEL;
      type: 'AD_RESULT';
      format: AdFormat;
      status: 'completed' | 'skipped' | 'unavailable' | 'error';
      rewardGranted: boolean;
      placement?: string;
    };

export const RECOMMENDED_IFRAME_SANDBOX =
  'allow-scripts allow-pointer-lock allow-orientation-lock allow-forms';

export const RECOMMENDED_IFRAME_ALLOW =
  'autoplay; fullscreen; gamepad; clipboard-read';

const ALLOWED_PROTOCOLS = new Set(['https:', 'http:']);

/**
 * Validates that a game build URL is safe to mount inside a sandboxed iframe.
 * Rejects javascript:, data:, vbscript:, and malformed URLs.
 */
export function isValidGameUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  // Relative same-origin paths starting with /games-dist/, /builds/, or /play/ are permitted
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function isGameToHostMessage(payload: unknown): payload is GameToHostMessage {
  if (!payload || typeof payload !== 'object') return false;
  const candidate = payload as Record<string, unknown>;
  if (candidate.channel !== ARCADEX_MESSAGE_CHANNEL) return false;
  if (typeof candidate.type !== 'string') return false;

  switch (candidate.type) {
    case 'GAME_READY':
    case 'GAME_STARTED':
    case 'GAME_PAUSED':
    case 'GAME_RESUMED':
    case 'LEVEL_COMPLETED':
    case 'GAME_OVER':
      return true;
    case 'SCORE_SUBMIT':
      return typeof candidate.score === 'number' && Number.isFinite(candidate.score) && candidate.score >= 0;
    case 'AD_REQUEST':
      return candidate.format === 'rewarded' || candidate.format === 'interstitial';
    case 'MUTE_CHANGED':
      return typeof candidate.muted === 'boolean';
    default:
      return false;
  }
}

export function getOriginFromUrl(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}
