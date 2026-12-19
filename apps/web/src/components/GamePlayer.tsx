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
import { BUTTON_VARIANTS } from '@arcadex/ui';

interface GamePlayerProps {
  title: string;
  gameUrl?: string;
  thumbnail?: string;
  orientation?: 'landscape' | 'portrait' | 'responsive';
  onStartPlay?: () => void;
}

/**
 * Reusable sandboxed HTML5 Game Player.
 * Never executes arbitrary uploaded JS in the host page origin.
 * Mounts future HTML5 builds inside a sandboxed iframe speaking @arcadex/game-sdk.
 */
export default function GamePlayer({
  title,
  gameUrl = '',
  thumbnail,
  orientation = 'landscape',
  onStartPlay,
}: GamePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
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

  useEffect(() => {
    if (!started || !hasValidBuild) return;
    const expectedOrigin = getOriginFromUrl(gameUrl);

    const handleMessage = (event: MessageEvent) => {
      if (expectedOrigin && event.origin !== expectedOrigin) return;
      if (!isGameToHostMessage(event.data)) return;

      if (event.data.type === 'GAME_READY') {
        iframeRef.current?.contentWindow?.postMessage(
          {
            channel: ARCADEX_MESSAGE_CHANNEL,
            type: 'HOST_INIT',
            playerName: 'Guest',
            muted,
          },
          expectedOrigin ?? '*',
        );
      } else if (event.data.type === 'GAME_OVER' && typeof event.data.score === 'number') {
        setStatusMessage(`Last score reported: ${event.data.score.toLocaleString()}`);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [started, hasValidBuild, gameUrl, muted]);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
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

  const handlePlayClick = () => {
    setStarted(true);
    onStartPlay?.();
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
                onClick={handlePlayClick}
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
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
