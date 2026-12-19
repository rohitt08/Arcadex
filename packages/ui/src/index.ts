export const BRAND_TOKENS = {
  name: 'Arcadex',
  tagline: 'Play original browser games, zero downloads.',
  colors: {
    primary: '#7856FF',
    secondary: '#FF914D',
    accent: '#FFD65A',
    background: '#F8F7FF',
    text: '#20213A',
    white: '#FFFFFF',
  },
} as const;

export const BUTTON_VARIANTS = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7856FF] px-5 py-2.5 text-sm font-bold text-white border-b-4 border-[#5636DA] shadow-[0_6px_16px_-6px_rgba(120,86,255,0.55)] transition-all hover:bg-[#6A47F7] active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7856FF] focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  secondary:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF914D] px-5 py-2.5 text-sm font-bold text-white border-b-4 border-[#D96923] shadow-[0_6px_16px_-6px_rgba(255,145,77,0.5)] transition-all hover:bg-[#F5823B] active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF914D] focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  accent:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFD65A] px-5 py-2.5 text-sm font-bold text-[#20213A] border-b-4 border-[#DCAC22] transition-all hover:bg-[#F7CA44] active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD65A] focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  ghost:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-[#20213A] border border-[#E5E1F7] transition-all hover:bg-[#EFEAFF] hover:border-[#CFC8F0] hover:text-[#5B3BE8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7856FF] focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  danger:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#EF4D6B] px-4 py-2.5 text-sm font-bold text-white border-b-4 border-[#C9304E] transition-all hover:bg-[#E13C5B] active:translate-y-0.5 active:border-b-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
} as const;

export const SURFACE_CARD =
  'rounded-3xl bg-white border border-[#E5E1F7] shadow-[0_8px_24px_-12px_rgba(32,33,58,0.1)]';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
