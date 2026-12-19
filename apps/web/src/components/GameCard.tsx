import { Heart, Monitor, Play, Smartphone, Sparkles, Tablet } from 'lucide-react';
import { motion } from 'framer-motion';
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
  const accentColor = category?.color ?? '#7856FF';
  const accentBg = category?.accentBg ?? '#EFEAFF';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="ax-card ax-card-hover group flex h-full flex-col overflow-hidden"
    >
      <a href={`/games/${game.slug}`} className="relative block aspect-[16/10] w-full overflow-hidden bg-[#EFEAFF]">
        {game.thumbnail ? (
          <img
            src={game.thumbnail}
            alt={game.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-2"
            style={{ backgroundColor: accentBg }}
          >
            <CategoryIcon name={category?.icon ?? 'Gamepad2'} className="h-10 w-10" style={{ color: accentColor }} />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: accentColor }}>
              {category?.name ?? 'Game'}
            </span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {game.isFeatured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD65A] px-2.5 py-1 text-[11px] font-bold text-[#20213A] shadow-sm">
              <Sparkles className="h-3 w-3" /> Featured
            </span>
          )}
          {game.isTrending && (
            <span className="rounded-full bg-[#FF914D] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              Trending
            </span>
          )}
        </div>

        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#20213A]/0 opacity-0 transition-all duration-200 group-hover:bg-[#20213A]/25 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#7856FF] shadow-lg transition-transform duration-200 group-hover:scale-105">
            <Play className="h-5 w-5 fill-current pl-0.5" />
          </span>
        </span>
      </a>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <a
              href={`/games/${game.slug}`}
              className="font-display block truncate text-lg font-bold text-[#20213A] transition-colors group-hover:text-[#7856FF]"
            >
              {game.title}
            </a>
            {category && (
              <a
                href={`/category/${category.slug}`}
                className="mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: accentBg, color: accentColor }}
              >
                {category.name}
              </a>
            )}
          </div>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(game.id)}
              aria-label={isFavorite ? `Remove ${game.title} from favourites` : `Save ${game.title} to favourites`}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                isFavorite
                  ? 'border-[#F7B8C5] bg-[#FEECEF] text-[#EF4D6B]'
                  : 'border-[#E5E1F7] bg-[#F8F7FF] text-[#8386A3] hover:border-[#CFC8F0] hover:text-[#EF4D6B]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <p className="mt-2 line-clamp-2 flex-1 text-sm text-[#585B7A]">
          {game.shortDescription || game.description || 'Published game ready to play in your browser.'}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-[#F0EDFB] pt-3 text-xs font-semibold text-[#8386A3]">
          <span className="inline-flex items-center gap-1.5" title="Supported devices">
            {game.supportedDevices.includes('desktop') && <Monitor className="h-3.5 w-3.5" />}
            {game.supportedDevices.includes('tablet') && <Tablet className="h-3.5 w-3.5" />}
            {game.supportedDevices.includes('mobile') && <Smartphone className="h-3.5 w-3.5" />}
          </span>
          <span>{game.playCount.toLocaleString()} plays</span>
        </div>
      </div>
    </motion.article>
  );
}

/**
 * Clearly-labeled empty placeholder slot card shown before games are published.
 * Never masquerades as a real game listing.
 */
export function GamePlaceholderCard({ slotLabel }: { slotLabel: string }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border-2 border-dashed border-[#D9D3F5] bg-white/75 p-3">
      <div className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-2xl bg-[#F4F1FF]">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#9B83FF] shadow-sm">
          <Sparkles className="h-5 w-5" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7A6EB5]">
          {slotLabel}
        </span>
      </div>
      <div className="mt-3 space-y-2 px-1 pb-1">
        <div className="h-4 w-2/3 rounded-full bg-[#EFEAFF]" />
        <div className="h-3 w-full rounded-full bg-[#F5F3FC]" />
        <div className="flex items-center justify-between pt-2">
          <span className="rounded-full bg-[#EFEAFF] px-2.5 py-1 text-[10px] font-bold text-[#6F57D9]">
            Awaiting publish
          </span>
          <a
            href="/games/template"
            className="text-xs font-bold text-[#7856FF] hover:underline"
          >
            Preview layout
          </a>
        </div>
      </div>
    </div>
  );
}
