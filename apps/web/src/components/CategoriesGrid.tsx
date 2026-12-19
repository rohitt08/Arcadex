import { useCatalog } from '@/lib/useCatalog';
import CategoryCard from './CategoryCard';

export default function CategoriesGrid() {
  const { state } = useCatalog();
  const categories = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const countMap = new Map<string, number>();
  for (const game of state.games) {
    if (game.status === 'published') {
      countMap.set(game.categoryId, (countMap.get(game.categoryId) ?? 0) + 1);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {categories.map((cat) => (
        <CategoryCard key={cat.id} category={cat} gameCount={countMap.get(cat.id) ?? 0} />
      ))}
    </div>
  );
}
