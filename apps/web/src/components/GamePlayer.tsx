import { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Maximize2,
  Minimize2,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ARCADEX_MESSAGE_CHANNEL,
  RECOMMENDED_IFRAME_ALLOW,
  RECOMMENDED_IFRAME_SANDBOX,
  getOriginFromUrl,
  isGameToHostMessage,
  isValidGameUrl,
} from '@arcadex/game-sdk';
import type { AdConfiguration } from '@arcadex/types';
import { getOrCreateVisitorId } from '@arcadex/utilities';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { getSupabaseClient } from '@/lib/supabase';

interface GamePlayerProps {
  gameId?: string;
  title: string;
  gameUrl?: string;
  thumbnail?: string;
  orientation?: 'landscape' | 'portrait' | 'responsive';
  allowFullscreen?: boolean;
  adsEnabled?: boolean;
  adConfig?: AdConfiguration | null;
  apiBase?: string;
  onStartPlay?: () => void;
}

/**
 * Reusable sandboxed HTML5 Game Player + shared AdManager bridge.
 * Never executes arbitrary uploaded JS in the host page origin.
 */
export default function GamePlayer({
  gameId,
  title,
  gameUrl = '',
  thumbnail,
  orientation = 'landscape',
  allowFullscreen = true,
  adsEnabled = true,
  adConfig = null,
  apiBase = '',
  onStartPlay,
}: GamePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const sessionIdRef = useRef<string | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const levelsRef = useRef<number>(0);
  const lastAdAtRef = useRef<number>(0);

  const [started, setStarted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const hasValidBuild = isValidGameUrl(gameUrl);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // End game session cleanly on unmount or page close
  useEffect(() => {
    return () => {
      if (sessionIdRef.current && startedAtRef.current && gameId) {
        const durationSeconds = Math.max(
          0,
          Math.round((Date.now() - startedAtRef.current) / 1000),
        );
        const { visitorId } = getOrCreateVisitorId();
        fetch(`${apiBase}/api/public/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            type: 'game_session_end',
            visitorId,
            gameId,
            sessionId: sessionIdRef.current,
            durationSeconds,
            levelsCompleted: levelsRef.current,
          }),
        }).catch(() => undefined);
      }
    };
  }, [apiBase, gameId]);

  useEffect(() => {
    if (!started || !hasValidBuild) return;
    const expectedOrigin = getOriginFromUrl(gameUrl);

    const handleMessage = async (event: MessageEvent) => {
      if (expectedOrigin && event.origin !== expectedOrigin) return;
      if (!isGameToHostMessage(event.data)) return;

      const reply = (msg: unknown) => {
        iframeRef.current?.contentWindow?.postMessage(msg, expectedOrigin ?? '*');
      };

      if (event.data.type === 'GAME_READY') {
        reply({
          channel: ARCADEX_MESSAGE_CHANNEL,
          type: 'HOST_INIT',
          playerName: 'Guest',
          muted,
          sessionId: sessionIdRef.current ?? undefined,
          adsEnabled: Boolean(adsEnabled && adConfig?.monetizationEnabled && !adConfig?.excluded),
        });
      } else if (event.data.type === 'LEVEL_COMPLETED') {
        levelsRef.current += 1;
      } else if (event.data.type === 'GAME_OVER' && typeof event.data.score === 'number') {
        setStatusMessage(`Last score reported: ${event.data.score.toLocaleString()}`);
      } else if (event.data.type === 'SCORE_SUBMIT' && gameId && sessionIdRef.current) {
        const supabase = getSupabaseClient();
        const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null;
        if (token) {
          fetch(`${apiBase}/api/public/scores`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              gameId,
              sessionId: sessionIdRef.current,
              score: event.data.score,
              metadata: event.data.metadata ?? {},
            }),
          }).catch(() => undefined);
        }
      } else if (event.data.type === 'AD_REQUEST') {
        const format = event.data.format;
        const { visitorId } = getOrCreateVisitorId();
        const canServeAds =
          adsEnabled &&
          adConfig?.monetizationEnabled &&
          adConfig.providerStatus === 'active' &&
          !adConfig.excluded &&
          ((format === 'interstitial' && adConfig.interstitialEnabled) ||
            (format === 'rewarded' && adConfig.rewardedEnabled));

        const cooldownMs = (adConfig?.cooldownSeconds ?? 120) * 1000;
        const inCooldown = Date.now() - lastAdAtRef.current < cooldownMs;

        if (!canServeAds || (format === 'interstitial' && inCooldown)) {
          reply({
            channel: ARCADEX_MESSAGE_CHANNEL,
            type: 'AD_RESULT',
            format,
            status: 'unavailable',
            rewardGranted: false,
            placement: event.data.placement,
          });
          return;
        }

        lastAdAtRef.current = Date.now();
        fetch(`${apiBase}/api/public/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'ad_event',
            visitorId,
            gameId,
            sessionId: sessionIdRef.current ?? undefined,
            adFormat: format,
            adEventType: 'request',
            providerName: adConfig?.providerName ?? 'none',
          }),
        }).catch(() => undefined);

        // No unverified client-side reward grant; provider SDK hook handles real completion
        reply({
          channel: ARCADEX_MESSAGE_CHANNEL,
          type: 'AD_RESULT',
          format,
          status: 'unavailable',
          rewardGranted: false,
          placement: event.data.placement,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [started, hasValidBuild, gameUrl, muted, gameId, adsEnabled, adConfig, apiBase]);

  const toggleFullscreen = async () => {
    if (!allowFullscreen || !containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setStatusMessage('Fullscreen is unavailable on this browser.');
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (iframeRef.current?.contentWindow && hasValidBuild) {
      const origin = getOriginFromUrl(gameUrl) ?? '*';
      iframeRef.current.contentWindow.postMessage(
        { channel: ARCADEX_MESSAGE_CHANNEL, type: 'HOST_MUTE', muted: next },
        origin,
      );
    }
  };

  const handlePlayClick = async () => {
    setStarted(true);
    startedAtRef.current = Date.now();
    onStartPlay?.();

    if (gameId) {
      const { visitorId, isReturning } = getOrCreateVisitorId();
      try {
        const supabase = getSupabaseClient();
        const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null;
        const res = await fetch(`${apiBase}/api/public/events`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            type: 'game_start',
            visitorId,
            isReturning,
            gameId,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { sessionId?: string };
          if (data.sessionId) sessionIdRef.current = data.sessionId;
        }
      } catch {
        // Offline / local fallback
      }
    }

    if (!hasValidBuild) {
      setStatusMessage('This game is coming soon. Please check back shortly!');
    }
  };

  const aspectClass =
    orientation === 'portrait'
      ? 'aspect-[9/12] max-w-md mx-auto'
      : 'aspect-[16/9]';

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-2xl border border-[#2A2E4F] bg-[#0B0C17] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.75)]"
    >
      <div className={`relative w-full ${aspectClass} bg-[#0B0C17]`}>
        {started && hasValidBuild ? (
          <iframe
            ref={iframeRef}
            src={gameUrl}
            title={title}
            sandbox={RECOMMENDED_IFRAME_SANDBOX}
            allow={RECOMMENDED_IFRAME_ALLOW}
            className="h-full w-full border-0 bg-[#141528]"
            loading="eager"
          />
        ) : (
          <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
            {thumbnail && (
              <img
                src={thumbnail}
                alt={title}
                className="absolute inset-0 h-full w-full object-cover opacity-20 blur-[2px]"
              />
            )}
            <div className="relative z-10 flex max-w-md flex-col items-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#7856FF] border-b-4 border-[#5031D3] shadow-lg">
                <Gamepad2 className="h-8 w-8 text-white" />
              </div>
              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFD65A]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Sandboxed HTML5 Player Ready
              </span>
              <h3 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {hasValidBuild ? `Ready to play ${title}` : 'Coming Soon'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#D7D5F0]">
                {hasValidBuild
                  ? 'Click Play to launch this game right inside your browser.'
                  : 'This game is launching soon. Check back shortly to play directly in your browser.'}
              </p>

              <button
                type="button"
                onClick={() => void handlePlayClick()}
                className={`${BUTTON_VARIANTS.secondary} mt-6 px-7 py-3 text-base`}
              >
                <Play className="h-5 w-5 fill-current" />
                {hasValidBuild ? 'Play Game' : 'Test Player Shell'}
              </button>

              {statusMessage && (
                <p className="mt-4 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-[#FFD65A]">
                  {statusMessage}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Player toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262A48] bg-[#131526] px-4 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#18B47E]" />
          <span className="truncate font-display text-sm font-bold">{title}</span>
          <span className="hidden rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C8C5E8] sm:inline">
            iframe sandbox
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {allowFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
