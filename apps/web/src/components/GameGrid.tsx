import type { Category, Game } from '@arcadex/types';
import GameCard from './GameCard';

interface GameGridProps {
  games: Game[];
  categories: Category[];
  favorites: string[];
  onToggleFavorite?: (gameId: string) => void;
  columns?: '3' | '4' | '5';
}

export default function GameGrid({
  games,
  categories,
  favorites,
  onToggleFavorite,
  columns = '4',
}: GameGridProps) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const favSet = new Set(favorites);
  const gridClass =
    columns === '5'
      ? 'grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
      : columns === '3'
        ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3'
        : 'grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-4';

  return (
    <div className={`${gridClass} ax-grid-perf`}>
      {games.map((game) => (
        <GameCard
          key={game.id}
          game={game}
          category={categoryMap.get(game.categoryId)}
          isFavorite={favSet.has(game.id)}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}
