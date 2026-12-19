interface BrandLogoProps {
  compact?: boolean;
}

export default function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7856FF] border-b-[3px] border-[#5333DA] shadow-[0_6px_14px_-6px_rgba(120,86,255,0.65)]">
        <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none" aria-hidden="true">
          <path
            d="M7 22c0-5 3.2-9 11-9s11 4 11 9c0 2.3-1.8 4.2-4.1 4.2-1.6 0-3-.9-3.7-2.2h-6.4c-.7 1.3-2.1 2.2-3.7 2.2C8.8 26.2 7 24.3 7 22Z"
            fill="#FFFFFF"
          />
          <rect x="11.2" y="19.6" width="4.8" height="1.8" rx="0.9" fill="#7856FF" />
          <rect x="12.7" y="18.1" width="1.8" height="4.8" rx="0.9" fill="#7856FF" />
          <circle cx="22.8" cy="19.2" r="1.4" fill="#FF914D" />
          <circle cx="25.4" cy="21.5" r="1.4" fill="#FFD65A" />
          <circle cx="18" cy="8.5" r="2.2" fill="#FFD65A" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-xl font-bold tracking-tight text-[#F4F5FF]">
            Arca<span className="text-[#9E86FF]">dex</span>
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7E82A6]">
            Play Portal
          </span>
        </span>
      )}
    </span>
  );
}
