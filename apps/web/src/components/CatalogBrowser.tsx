import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { GameSortOption } from '@arcadex/utilities';
import { useCatalog } from '@/lib/useCatalog';
import CustomSelect from './CustomSelect';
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
  emptyTitle = 'New games coming soon',
  emptyDescription = 'We are getting our first collection of original browser games ready. Browse categories and check back soon!',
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
      <div className="space-y-5">
        <div className="ax-card relative z-30 flex flex-col gap-3.5 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 lg:max-w-md">
            <SearchBar
              initialQuery={search}
              onChangeQuery={setSearch}
              navigateOnSubmit={false}
              placeholder="Search titles, descriptions, or tags..."
            />
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            {!lockCategory && (
              <CustomSelect
                id="category-filter"
                ariaLabel="Filter by category"
                value={selectedCategory}
                onChange={setSelectedCategory}
                icon={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
                minWidthClass="w-full sm:w-auto sm:min-w-[175px]"
                options={[
                  { value: 'all', label: 'All Categories' },
                  ...categories.map((cat) => ({ value: cat.slug, label: cat.name })),
                ]}
              />
            )}

            <CustomSelect
              id="sort-filter"
              ariaLabel="Sort games"
              value={sort}
              onChange={(val) => setSort(val as GameSortOption)}
              icon={<ArrowUpDown className="h-4 w-4" aria-hidden="true" />}
              minWidthClass="w-full sm:w-auto sm:min-w-[165px]"
              options={[
                { value: 'newest', label: 'Newest First' },
                { value: 'popular', label: 'Most Popular' },
                { value: 'title', label: 'A to Z' },
              ]}
            />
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
                  : 'border border-[#2A2E4F] bg-[#16182C] text-[#A8ACC8] hover:border-[#4B5187] hover:text-white'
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
                    ? 'text-[#141526]'
                    : 'border border-[#2A2E4F] bg-[#16182C] text-[#A8ACC8] hover:border-[#4B5187] hover:text-white'
                }`}
                style={selectedCategory === cat.slug ? { backgroundColor: cat.color } : undefined}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-xs font-semibold text-[#A8ACC8]">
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
              className="inline-flex items-center gap-1 text-xs font-bold text-[#A991FF] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset filters
            </button>
          )}
        </div>

        {filtered.length > 0 ? (
          <GameGrid
            columns="5"
            games={filtered}
            categories={categories}
            favorites={state.favorites}
            onToggleFavorite={(id) => service.toggleFavorite(id)}
          />
        ) : hasFilters ? (
          <EmptyState
            variant="search"
            title="No matching games found"
            description="Try a different keyword or switch category filters to explore other genres."
            actionLabel="Browse All Categories"
            actionHref="/categories"
          />
        ) : (
          <EmptyState
            variant="arcade"
            title={emptyTitle}
            description={emptyDescription}
            actionLabel="Browse Categories"
            actionHref="/categories"
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
