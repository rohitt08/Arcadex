import { ChevronRight } from 'lucide-react';
import type { Category } from '@arcadex/types';
import CategoryIcon from './CategoryIcon';

interface CategoryCardProps {
  category: Category;
  gameCount?: number;
  compact?: boolean;
}

export default function CategoryCard({
  category,
  gameCount = 0,
  compact = false,
}: CategoryCardProps) {
  if (compact) {
    return (
      <a
        href={`/category/${category.slug}`}
        className="group flex h-full items-center gap-3 rounded-2xl border border-[#2A2E4F] bg-[#16182C] p-3 shadow-[0_4px_14px_-8px_rgba(0,0,0,0.5)] transition-all hover:-translate-y-0.5 hover:border-[#4B5187] hover:bg-[#1B1E35]"
      >
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105"
          style={{ backgroundColor: category.accentBg, color: category.color }}
        >
          <CategoryIcon name={category.icon} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display truncate text-sm font-bold text-[#F4F5FF] group-hover:text-[#A991FF]">
            {category.name}
          </h3>
          <p className="truncate text-[11px] font-semibold text-[#7E82A6]">
            {gameCount === 0 ? 'Coming soon' : `${gameCount} ${gameCount === 1 ? 'game' : 'games'}`}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#595E85] transition-transform group-hover:translate-x-0.5 group-hover:text-[#A991FF]" />
      </a>
    );
  }

  return (
    <a
      href={`/category/${category.slug}`}
      className="ax-card ax-card-hover group flex h-full flex-col p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
          style={{ backgroundColor: category.accentBg, color: category.color }}
        >
          <CategoryIcon name={category.icon} className="h-5 w-5" />
        </div>
        <span
          className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
          style={{ backgroundColor: category.accentBg, color: category.color }}
        >
          {gameCount === 0 ? 'Soon' : `${gameCount}`}
        </span>
      </div>

      <h3 className="font-display mt-3 text-base font-bold text-[#F4F5FF] group-hover:text-[#A991FF]">
        {category.name}
      </h3>
      <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-[#A8ACC8]">
        {category.description}
      </p>
    </a>
  );
}
