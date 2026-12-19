import { Clock, Heart, Play, Sparkles } from 'lucide-react';
import type { Category, Game } from '@arcadex/types';
import CategoryIcon from './CategoryIcon';

interface GameCardProps {
  game: Game;
  category?: Category;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
}

export default function GameCard({
  game,
  category,
  isFavorite = false,
  onToggleFavorite,
}: GameCardProps) {
  const accentColor = category?.color ?? '#A18AFF';
  const accentBg = category?.accentBg ?? 'rgba(120, 86, 255, 0.18)';

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#2A2E4F] bg-[#16182C] shadow-[0_6px_18px_-10px_rgba(0,0,0,0.6)] transition-transform duration-150 will-change-transform hover:-translate-y-0.5 hover:border-[#4B5187]">
      <a
        href={`/games/${game.slug}`}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#1E213A]"
      >
        {game.thumbnail ? (
          <img
            src={game.thumbnail}
            alt={game.title}
            loading="lazy"
            decoding="async"
            width={400}
            height={250}
            className="h-full w-full object-cover transition-transform duration-300 will-change-transform group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-1.5"
            style={{ backgroundColor: accentBg }}
          >
            <CategoryIcon
              name={category?.icon ?? 'Gamepad2'}
              className="h-9 w-9"
              style={{ color: accentColor }}
            />
            <span
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: accentColor }}
            >
              {category?.name ?? 'Game'}
            </span>
          </div>
        )}

        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {game.isFeatured && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#FFD65A] px-2 py-0.5 text-[10px] font-bold text-[#141526] shadow-sm">
              <Sparkles className="h-2.5 w-2.5" /> Top
            </span>
          )}
          {game.isTrending && (
            <span className="rounded-md bg-[#FF914D] px-2 py-0.5 text-[10px] font-bold text-[#141526] shadow-sm">
              Hot
            </span>
          )}
        </div>

        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0E0F1C]/0 opacity-0 transition-opacity duration-200 group-hover:bg-[#0E0F1C]/45 group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#7856FF] text-white shadow-lg transition-transform duration-200 group-hover:scale-105">
            <Play className="h-5 w-5 fill-current pl-0.5" />
          </span>
        </span>
      </a>

      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <a
            href={`/games/${game.slug}`}
            className="font-display block truncate text-sm font-bold leading-snug text-[#F4F5FF] transition-colors group-hover:text-[#A991FF]"
          >
            {game.title}
          </a>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#7E82A6]">
            {category && (
              <span className="truncate" style={{ color: accentColor }}>
                {category.name}
              </span>
            )}
            <span>·</span>
            <span className="shrink-0">{game.playCount.toLocaleString()} plays</span>
          </div>
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={() => onToggleFavorite(game.id)}
            aria-label={
              isFavorite ? `Remove ${game.title} from favourites` : `Save ${game.title} to favourites`
            }
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
              isFavorite
                ? 'border-[#FF5E7E]/50 bg-[#FF5E7E]/20 text-[#FF7A95]'
                : 'border-[#2E3357] bg-[#1E213A] text-[#8F93B5] hover:border-[#FF5E7E]/40 hover:text-[#FF7A95]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>
    </article>
  );
}

const SLOT_ACCENTS = {
  violet: {
    border: 'border-[#7856FF]/40',
    well: 'bg-[#7856FF]/12',
    badge: 'border-[#7856FF]/40 bg-[#7856FF]/20 text-[#B9A7FF]',
    label: 'text-[#D6CCFF]',
  },
  cyan: {
    border: 'border-[#22D3EE]/35',
    well: 'bg-[#22D3EE]/10',
    badge: 'border-[#22D3EE]/35 bg-[#22D3EE]/18 text-[#67E8F9]',
    label: 'text-[#CCF6FC]',
  },
  orange: {
    border: 'border-[#FF914D]/35',
    well: 'bg-[#FF914D]/10',
    badge: 'border-[#FF914D]/35 bg-[#FF914D]/18 text-[#FFB07A]',
    label: 'text-[#FFD9BD]',
  },
  gold: {
    border: 'border-[#FFD65A]/35',
    well: 'bg-[#FFD65A]/10',
    badge: 'border-[#FFD65A]/35 bg-[#FFD65A]/18 text-[#FFE07D]',
    label: 'text-[#FFF0BC]',
  },
  mint: {
    border: 'border-[#2EE6A6]/35',
    well: 'bg-[#2EE6A6]/10',
    badge: 'border-[#2EE6A6]/35 bg-[#2EE6A6]/18 text-[#6BF0C1]',
    label: 'text-[#CCFBE9]',
  },
} as const;

export function GamePlaceholderCard({
  slotLabel,
  large = false,
  accent = 'violet',
}: {
  slotLabel: string;
  large?: boolean;
  accent?: keyof typeof SLOT_ACCENTS;
}) {
  const tone = SLOT_ACCENTS[accent];
  return (
    <div
      className={`relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border-2 border-dashed ${tone.border} bg-[#16182C]/90 transition-colors ${
        large ? 'min-h-[220px] p-5' : 'p-2.5'
      }`}
    >
      <div
        className={`relative flex w-full flex-1 flex-col items-center justify-center gap-2 rounded-xl ${tone.well} ${
          large ? 'min-h-[160px] p-6' : 'aspect-[16/10]'
        }`}
      >
        <span
          className={`flex items-center justify-center rounded-2xl border ${tone.badge} ${
            large ? 'h-14 w-14' : 'h-9 w-9'
          }`}
        >
          <Sparkles className={large ? 'h-7 w-7' : 'h-4 w-4'} />
        </span>
        <span
          className={`font-display font-bold ${tone.label} ${
            large ? 'text-lg' : 'text-[11px] uppercase tracking-[0.08em]'
          }`}
        >
          {slotLabel}
        </span>
        {large && (
          <p className="max-w-xs text-center text-xs text-[#B8BCD6]">
            Our first featured browser game is landing soon. Check back shortly to play right in
            your browser.
          </p>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
        <span className="truncate text-[11px] font-bold text-[#9599BA]">New release</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#7E82A6]">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Coming soon
        </span>
      </div>
    </div>
  );
}
