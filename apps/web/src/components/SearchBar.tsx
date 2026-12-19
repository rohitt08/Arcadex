import { useState, type FormEvent } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  initialQuery?: string;
  placeholder?: string;
  onChangeQuery?: (value: string) => void;
  navigateOnSubmit?: boolean;
  className?: string;
}

export default function SearchBar({
  initialQuery = '',
  placeholder = 'Search games, genres, or tags...',
  onChangeQuery,
  navigateOnSubmit = true,
  className = '',
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (navigateOnSubmit) {
      const encoded = encodeURIComponent(query.trim());
      window.location.href = encoded ? `/games?q=${encoded}` : '/games';
    } else if (onChangeQuery) {
      onChangeQuery(query);
    }
  };

  return (
    <form onSubmit={handleSubmit} role="search" className={`relative w-full ${className}`}>
      <label htmlFor="arcadex-search" className="sr-only">
        Search games
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8386A3]"
        aria-hidden="true"
      />
      <input
        id="arcadex-search"
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          onChangeQuery?.(e.target.value);
        }}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-[#E5E1F7] bg-[#F8F7FF] py-2.5 pl-10 pr-9 text-sm font-medium text-[#20213A] placeholder:text-[#8386A3] transition-colors focus:border-[#7856FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7856FF]/20"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            onChangeQuery?.('');
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#8386A3] hover:bg-[#EFEAFF] hover:text-[#20213A] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </form>
  );
}
