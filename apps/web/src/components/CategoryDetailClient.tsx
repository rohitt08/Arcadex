import { useEffect, useState } from 'react';
import { useCatalog } from '@/lib/useCatalog';
import CatalogBrowser from './CatalogBrowser';
import CategoryIcon from './CategoryIcon';
import EmptyState from './EmptyState';

export default function CategoryDetailClient() {
  const { state, ready } = useCatalog();
  const [slug, setSlug] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const parts = window.location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    setSlug(parts[1] ?? '');
  }, []);

  if (!ready) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="h-32 animate-pulse rounded-2xl bg-[#16182C]" />
      </div>
    );
  }

  const category = state.categories.find((c) => c.slug === slug);

  if (!category) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <EmptyState
          variant="search"
          title="Category not found"
          description="We could not find that game category."
          actionLabel="Explore Categories"
          actionHref="/categories"
          secondaryLabel="All Games"
          secondaryHref="/games"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <header
        className="mb-6 flex items-center gap-4 rounded-2xl border border-[#2A2E4F] bg-[#16182C] p-5 sm:p-6"
        style={{ borderTop: `4px solid ${category.color}` }}
      >
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: category.accentBg, color: category.color }}
        >
          <CategoryIcon name={category.icon} className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F5FF] sm:text-3xl">
            {category.name} Games
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#A8ACC8]">{category.description}</p>
        </div>
      </header>

      <CatalogBrowser
        initialCategorySlug={category.slug}
        lockCategory={true}
        emptyTitle={`${category.name} games coming soon`}
        emptyDescription={`We are preparing new ${category.name} titles right now. Explore another genre while you wait!`}
      />
    </div>
  );
}
