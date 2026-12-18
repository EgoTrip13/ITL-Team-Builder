import { useState } from 'react';
import type { Rarity } from '../types/game';

interface UnitAvatarProps {
  src?: string;
  name: string;
  rarity: Rarity;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  levelBadge?: number;
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-7 w-7 rounded-md text-[10px]',
  sm: 'h-10 w-10 rounded-lg text-xs',
  md: 'h-14 w-14 rounded-xl text-sm',
  lg: 'h-16 w-16 rounded-xl text-base',
};

const RARITY_FRAME: Record<Rarity, string> = {
  Mythic:
    'border-2 border-[#eb2727] bg-[radial-gradient(circle_at_top,#521015,#0b1322)] shadow-[0_0_14px_rgba(235,39,39,0.28)]',
  Legendary:
    'border-2 border-[#ec8726] bg-[radial-gradient(circle_at_top,#4d2b0d,#0b1322)] shadow-[0_0_14px_rgba(236,135,38,0.24)]',
  Epic:
    'border-2 border-[#d75cfb] bg-[radial-gradient(circle_at_top,#3c144d,#0b1322)] shadow-[0_0_12px_rgba(215,92,251,0.22)]',
  Rare:
    'border-2 border-[#34adef] bg-[radial-gradient(circle_at_top,#0f3352,#0b1322)] shadow-[0_0_10px_rgba(52,173,239,0.18)]',
};

export function UnitAvatar({
  src,
  name,
  rarity,
  size = 'md',
  levelBadge,
  className = '',
}: UnitAvatarProps) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`relative aspect-square shrink-0 overflow-clip ${SIZE_CLASSES[size]} ${RARITY_FRAME[rarity]} ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="block h-full w-full object-cover object-top"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-bold text-[#e5e5c7]">
          {initials}
        </div>
      )}
      {levelBadge != null && (
        <span className="tabular-nums absolute right-0.5 bottom-0.5 rounded bg-[#060d1c]/90 px-1 py-0.2 text-[9px] font-extrabold leading-tight text-[#ffdd6e] ring-1 ring-[#d6bb63]/40">
          {levelBadge}
        </span>
      )}
    </div>
  );
}
