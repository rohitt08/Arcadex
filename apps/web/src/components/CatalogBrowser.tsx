import { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { GameSortOption } from '@arcadex/utilities';
import { useCatalog } from '@/lib/useCatalog';
import EmptyState from './EmptyState';
import ErrorBoundary from './ErrorBoundary';
import GameGrid from './GameGrid';
import SearchBar from './SearchBar';

interface CatalogBrowserProps {
  initialCategorySlug?: string;
  initialSort?: GameSortOption;
  lockCategory?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export default function CatalogBrowser({
  initialCategorySlug = 'all',
  initialSort = 'newest',
  lockCategory = false,
  emptyTitle = 'No games published yet',
  emptyDescription = 'Your Arcadex catalogue is clean and ready. Add and publish your first HTML5 game from the Admin Dashboard to populate this page automatically.',
}: CatalogBrowserProps) {
  const { state, ready, service } = useCatalog();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategorySlug);
  const [sort, setSort] = useState<GameSortOption>(initialSort);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) setSearch(q);
    if (!lockCategory) {
      const cat = params.get('category');
      if (cat) setSelectedCategory(cat);
    }
  }, [lockCategory]);

  const categories = useMemo(
    () => [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [state.categories],
  );

  const filtered = useMemo(() => {
    if (!ready) return [];
    return service.getGames({
      search,
      categorySlug: selectedCategory,
      status: 'published',
      sort,
    });
  }, [ready, state, search, selectedCategory, sort, service]);

  const hasFilters = Boolean(search.trim()) || (!lockCategory && selectedCategory !== 'all');

  return (
    <ErrorBoundary fallbackTitle="Catalogue view encountered an error">
      <div className="space-y-6">
        <div className="ax-card flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 lg:max-w-md">
            <SearchBar
              initialQuery={search}
              onChangeQuery={setSearch}
              navigateOnSubmit={false}
              placeholder="Search titles, descriptions, or tags..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!lockCategory && (
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#8386A3]" aria-hidden="true" />
                <label htmlFor="category-filter" className="sr-only">
                  Filter by category
                </label>
                <select
                  id="category-filter"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm font-semibold text-[#20213A] focus:border-[#7856FF] focus:outline-none focus:ring-2 focus:ring-[#7856FF]/20"
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="sort-filter" className="sr-only">
                Sort games
              </label>
              <select
                id="sort-filter"
                value={sort}
                onChange={(e) => setSort(e.target.value as GameSortOption)}
                className="rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm font-semibold text-[#20213A] focus:border-[#7856FF] focus:outline-none focus:ring-2 focus:ring-[#7856FF]/20"
              >
                <option value="newest">Newest First</option>
                <option value="popular">Most Popular</option>
                <option value="title">A to Z</option>
              </select>
            </div>
          </div>
        </div>

        {!lockCategory && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#7856FF] text-white'
                  : 'border border-[#E5E1F7] bg-white text-[#585B7A] hover:bg-[#EFEAFF]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  selectedCategory === cat.slug
                    ? 'text-white'
                    : 'border border-[#E5E1F7] bg-white text-[#585B7A] hover:bg-[#EFEAFF]'
                }`}
                style={selectedCategory === cat.slug ? { backgroundColor: cat.color } : undefined}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-sm font-semibold text-[#585B7A]">
          <span>
            {filtered.length} {filtered.length === 1 ? 'game' : 'games'} found
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                if (!lockCategory) setSelectedCategory('all');
              }}
              className="text-xs font-bold text-[#7856FF] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {filtered.length > 0 ? (
          <GameGrid
            games={filtered}
            categories={categories}
            favorites={state.favorites}
            onToggleFavorite={(id) => service.toggleFavorite(id)}
          />
        ) : hasFilters ? (
          <EmptyState
            variant="search"
            title="No matching games found"
            description="Try a different keyword or switch category filters. Remember: the catalogue starts empty until games are published."
            actionLabel="Browse All Categories"
            actionHref="/categories"
          />
        ) : (
          <EmptyState
            variant="arcade"
            title={emptyTitle}
            description={emptyDescription}
            actionLabel="Open Admin Dashboard"
            actionHref="/admin"
            secondaryLabel="Preview Game Page Template"
            secondaryHref="/games/template"
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
