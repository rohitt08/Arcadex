import type { Category, Game } from '@arcadex/types';
import GameCard from './GameCard';

interface GameGridProps {
  games: Game[];
  categories: Category[];
  favorites: string[];
  onToggleFavorite?: (gameId: string) => void;
  columns?: '3' | '4';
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
    columns === '3'
      ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

  return (
    <div className={gridClass}>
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
