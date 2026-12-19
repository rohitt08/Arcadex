import { ArrowRight } from 'lucide-react';
import type { Category } from '@arcadex/types';
import CategoryIcon from './CategoryIcon';

interface CategoryCardProps {
  category: Category;
  gameCount?: number;
}

export default function CategoryCard({ category, gameCount = 0 }: CategoryCardProps) {
  return (
    <a
      href={`/category/${category.slug}`}
      className="ax-card ax-card-hover group flex h-full flex-col p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3"
          style={{ backgroundColor: category.accentBg, color: category.color }}
        >
          <CategoryIcon name={category.icon} className="h-6 w-6" />
        </div>
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-bold"
          style={{ backgroundColor: category.accentBg, color: category.color }}
        >
          {gameCount === 0 ? 'Coming soon' : `${gameCount} ${gameCount === 1 ? 'game' : 'games'}`}
        </span>
      </div>

      <h3 className="font-display mt-4 text-lg font-bold text-[#20213A] group-hover:text-[#7856FF]">
        {category.name}
      </h3>
      <p className="mt-1 line-clamp-2 flex-1 text-sm text-[#585B7A]">{category.description}</p>

      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#7856FF]">
        Explore category
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
      </span>
    </a>
  );
}
