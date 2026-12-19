export const BRAND_TOKENS = {
  name: 'Arcadex',
  tagline: 'Play original browser games, zero downloads.',
  colors: {
    primary: '#7856FF',
    secondary: '#FF914D',
    accent: '#FFD65A',
    background: '#0E0F1C',
    surface: '#16182C',
    text: '#F4F5FF',
    white: '#FFFFFF',
  },
} as const;

export const BUTTON_VARIANTS = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7856FF] px-5 py-2.5 text-sm font-bold text-white border-b-4 border-[#5333DA] shadow-[0_8px_20px_-8px_rgba(120,86,255,0.65)] transition-all hover:bg-[#8567FF] active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E86FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0F1C] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  secondary:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF914D] px-5 py-2.5 text-sm font-bold text-[#141526] border-b-4 border-[#C96322] shadow-[0_8px_20px_-8px_rgba(255,145,77,0.55)] transition-all hover:bg-[#FFA063] active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF914D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0F1C] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  accent:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFD65A] px-5 py-2.5 text-sm font-bold text-[#141526] border-b-4 border-[#C99B16] transition-all hover:bg-[#FFDF7A] active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD65A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0F1C] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  ghost:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E213A] px-4 py-2.5 text-sm font-semibold text-[#F4F5FF] border border-[#2F3459] transition-all hover:bg-[#282C4D] hover:border-[#4B5187] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7856FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E0F1C] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
  danger:
    'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF5E7E] px-4 py-2.5 text-sm font-bold text-white border-b-4 border-[#C92E4F] transition-all hover:bg-[#FF738F] active:translate-y-0.5 active:border-b-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
} as const;

export const SURFACE_CARD =
  'rounded-2xl bg-[#16182C] border border-[#2A2E4F] shadow-[0_8px_24px_-10px_rgba(0,0,0,0.55)]';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
