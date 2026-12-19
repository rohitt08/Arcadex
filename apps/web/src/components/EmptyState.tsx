import { BUTTON_VARIANTS } from '@arcadex/ui';

type IllustrationVariant = 'arcade' | 'search' | 'heart' | 'clock' | 'trophy' | 'sparkles';

interface EmptyStateProps {
  title: string;
  description: string;
  variant?: IllustrationVariant;
  actionLabel?: string;
  actionHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  compact?: boolean;
}

function SpotIllustration({ variant }: { variant: IllustrationVariant }) {
  const accentMap: Record<IllustrationVariant, { bg: string; main: string; dot: string }> = {
    arcade: { bg: 'rgba(120, 86, 255, 0.16)', main: '#A18AFF', dot: '#FFD65A' },
    search: { bg: 'rgba(77, 168, 255, 0.16)', main: '#5CB4FF', dot: '#FF914D' },
    heart: { bg: 'rgba(255, 94, 126, 0.16)', main: '#FF7A95', dot: '#FFD65A' },
    clock: { bg: 'rgba(255, 145, 77, 0.16)', main: '#FF9E61', dot: '#A18AFF' },
    trophy: { bg: 'rgba(255, 214, 90, 0.16)', main: '#FFD65A', dot: '#A18AFF' },
    sparkles: { bg: 'rgba(34, 209, 150, 0.16)', main: '#2EE0A3', dot: '#FF914D' },
  };
  const c = accentMap[variant];

  return (
    <div
      className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem]"
      style={{ backgroundColor: c.bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 88 88" className="h-20 w-20" fill="none">
        <circle cx="18" cy="20" r="4" fill={c.dot} opacity="0.9" />
        <circle cx="72" cy="24" r="3" fill={c.main} opacity="0.55" />
        <path d="M68 62l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5L68 62Z" fill={c.dot} />
        {variant === 'arcade' && (
          <>
            <rect x="20" y="28" width="48" height="34" rx="12" fill="#1E213A" stroke={c.main} strokeWidth="3" />
            <rect x="29" y="38" width="12" height="4" rx="2" fill={c.main} />
            <rect x="33" y="34" width="4" height="12" rx="2" fill={c.main} />
            <circle cx="53" cy="39" r="3.2" fill="#FF914D" />
            <circle cx="59" cy="45" r="3.2" fill="#FFD65A" />
            <path d="M36 28v-5c0-3 2.5-5 5.5-5H50" stroke={c.main} strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        {variant === 'search' && (
          <>
            <circle cx="40" cy="40" r="16" fill="#1E213A" stroke={c.main} strokeWidth="3.5" />
            <path d="M52 52l12 12" stroke={c.main} strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="35" cy="35" r="3.5" fill={c.dot} />
          </>
        )}
        {variant === 'heart' && (
          <path
            d="M44 63s-20-12-20-26c0-6.5 5-11.5 11.2-11.5 3.8 0 7.1 2 8.8 5 1.7-3 5-5 8.8-5C59 25.5 64 30.5 64 37c0 14-20 26-20 26Z"
            fill="#1E213A"
            stroke={c.main}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        )}
        {variant === 'clock' && (
          <>
            <circle cx="44" cy="44" r="19" fill="#1E213A" stroke={c.main} strokeWidth="3.5" />
            <path d="M44 33v12l8 5" stroke={c.main} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {variant === 'trophy' && (
          <>
            <path d="M29 25h30v14c0 8.5-6.5 15-15 15s-15-6.5-15-15V25Z" fill="#1E213A" stroke={c.main} strokeWidth="3.5" />
            <path d="M29 31h-6c0 7 3 11 7 11M59 31h6c0 7-3 11-7 11" stroke={c.main} strokeWidth="3" strokeLinecap="round" />
            <path d="M44 54v8M35 63h18" stroke={c.main} strokeWidth="3.5" strokeLinecap="round" />
          </>
        )}
        {variant === 'sparkles' && (
          <path d="M44 18l5.5 16.5L66 40l-16.5 5.5L44 62l-5.5-16.5L22 40l16.5-5.5L44 18Z" fill="#1E213A" stroke={c.main} strokeWidth="3.5" strokeLinejoin="round" />
        )}
      </svg>
    </div>
  );
}

export default function EmptyState({
  title,
  description,
  variant = 'arcade',
  actionLabel,
  actionHref,
  secondaryLabel,
  secondaryHref,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`ax-card ax-grid-pattern relative overflow-hidden text-center ${
        compact ? 'px-6 py-8' : 'px-6 py-12 sm:px-10 sm:py-14'
      }`}
    >
      <SpotIllustration variant={variant} />
      <h3 className={`font-display font-bold text-[#F4F5FF] ${compact ? 'mt-4 text-lg' : 'mt-5 text-2xl'}`}>
        {title}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#A8ACC8]">
        {description}
      </p>
      {(actionLabel && actionHref) || (secondaryLabel && secondaryHref) ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && actionHref && (
            <a href={actionHref} className={BUTTON_VARIANTS.primary}>
              {actionLabel}
            </a>
          )}
          {secondaryLabel && secondaryHref && (
            <a href={secondaryHref} className={BUTTON_VARIANTS.ghost}>
              {secondaryLabel}
            </a>
          )}
        </div>
      ) : null}
    </div>
  );
}
