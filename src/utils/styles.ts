import type { ExtendedElement, Rarity, TierGrade } from '../types/game';

export const ELEMENT_BADGE: Record<ExtendedElement, string> = {
  Fire: 'bg-[#f05d56]/15 text-[#ff9b8e] border-[#f05d56]/45',
  Water: 'bg-[#34adef]/15 text-[#7fd3ff] border-[#34adef]/45',
  Earth: 'bg-[#b17a44]/20 text-[#e6ba8a] border-[#b17a44]/50',
  Wind: 'bg-[#59c3c9]/15 text-[#8ce8ed] border-[#59c3c9]/45',
  Light: 'bg-[#ffdd6e]/15 text-[#ffe89a] border-[#d6bb63]/50',
  Dark: 'bg-[#8e7cff]/18 text-[#c2b8ff] border-[#8e7cff]/45',
  Astral: 'bg-[#d75cfb]/18 text-[#efadff] border-[#d75cfb]/45',
  Neutral: 'bg-[#20374f]/65 text-[#d5deee] border-[#3b5a8c]/55',
};

export const ELEMENT_DOT: Record<ExtendedElement, string> = {
  Fire: 'bg-[#f05d56]',
  Water: 'bg-[#34adef]',
  Earth: 'bg-[#c98e54]',
  Wind: 'bg-[#59c3c9]',
  Light: 'bg-[#ffdd6e]',
  Dark: 'bg-[#8e7cff]',
  Astral: 'bg-[#d75cfb]',
  Neutral: 'bg-[#9aabbf]',
};

export const RARITY_HEX: Record<Rarity, string> = {
  Mythic: '#eb2727',
  Legendary: '#ec8726',
  Epic: '#d75cfb',
  Rare: '#34adef',
};

export const RARITY_BORDER: Record<Rarity, string> = {
  Mythic: 'border-[#eb2727]/55 shadow-[0_8px_24px_rgba(235,39,39,0.14)]',
  Legendary: 'border-[#ec8726]/55 shadow-[0_8px_24px_rgba(236,135,38,0.13)]',
  Epic: 'border-[#d75cfb]/45 shadow-[0_8px_24px_rgba(215,92,251,0.11)]',
  Rare: 'border-[#34adef]/40 shadow-[0_8px_20px_rgba(52,173,239,0.09)]',
};

export const RARITY_TOP_BAR: Record<Rarity, string> = {
  Mythic: 'from-[#eb2727] via-[#ff6b6b] to-[#eb2727]',
  Legendary: 'from-[#d97014] via-[#ffbe55] to-[#ec8726]',
  Epic: 'from-[#a638cc] via-[#e48aff] to-[#d75cfb]',
  Rare: 'from-[#1f83bd] via-[#6fd0ff] to-[#34adef]',
};

export const RARITY_TEXT: Record<Rarity, string> = {
  Mythic: 'text-[#ff6b6b]',
  Legendary: 'text-[#ffae57]',
  Epic: 'text-[#e69bff]',
  Rare: 'text-[#6fd0ff]',
};

export const GRADE_BADGE: Record<TierGrade, string> = {
  'S+': 'bg-[#ffdd6e]/20 text-[#ffe89a] border-[#d6bb63]/65',
  S: 'bg-[#ec8726]/18 text-[#ffbe78] border-[#ec8726]/50',
  A: 'bg-[#d75cfb]/18 text-[#ebb0ff] border-[#d75cfb]/45',
  B: 'bg-[#34adef]/18 text-[#85d7ff] border-[#34adef]/45',
  C: 'bg-[#20374f]/80 text-[#c7d4e6] border-[#3b5a8c]/55',
  D: 'bg-[#16273f]/80 text-[#9aabbf] border-[#20374f]',
  E: 'bg-[#0b1322] text-[#6d8099] border-[#16273f]',
};
