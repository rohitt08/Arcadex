import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  id?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  icon?: React.ReactNode;
  ariaLabel: string;
  minWidthClass?: string;
}

export default function CustomSelect({
  id,
  value,
  options,
  onChange,
  icon,
  ariaLabel,
  minWidthClass = 'min-w-[160px]',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div ref={rootRef} className={`relative ${minWidthClass}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all cursor-pointer ${
          open
            ? 'border-[#7856FF] bg-[#232747] text-white ring-2 ring-[#7856FF]/25'
            : 'border-[#2C3156] bg-[#1E213A] text-[#F4F5FF] hover:border-[#484E82] hover:bg-[#232747]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon && <span className="shrink-0 text-[#9599BA]">{icon}</span>}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#9599BA] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#A991FF]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-50 mt-2 max-h-64 w-full min-w-[180px] overflow-y-auto rounded-2xl border border-[#2F3459] bg-[#16182C] p-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.75)] ax-no-scrollbar"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7856FF]/20 text-white'
                      : 'text-[#C8CCF0] hover:bg-[#232747] hover:text-white'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="h-4 w-4 shrink-0 text-[#A991FF]" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
