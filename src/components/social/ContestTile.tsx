import RarityBadge from '@/components/RarityBadge';
import ShinyMark from '@/components/ShinyMark';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import type { Rarity } from '@/data/mockData';
import { rarityTileBorder } from '@/lib/bestiary';
import { hapticTap } from '@/lib/haptics';
import { thumbUrl } from '@/lib/imageUrl';

export interface ContestTileProps {
  image: string;
  rarity: string;
  name: string;
  isShiny?: boolean;
  frameless?: boolean;
  size?: number;
  aspectClass?: string;
  onOpen?: () => void;
  children?: React.ReactNode;
}

export default function ContestTile({
  image,
  rarity,
  name,
  isShiny,
  frameless,
  size = 600,
  aspectClass = 'aspect-[3/4]',
  onOpen,
  children,
}: ContestTileProps) {
  return (
    <div
      className={`${onOpen ? 'cursor-pointer active:scale-[0.985] transition-transform ' : ''}game-tile relative block w-full ${aspectClass} rounded-xl overflow-hidden bg-card ${frameless ? 'tile-frame-none' : `border-[5px] ${rarityTileBorder[rarity as Rarity] || 'tile-border-plain border-border'}`}`}
    >
      {onOpen ? (
        <button
          type="button"
          aria-label={name}
          onClick={() => { hapticTap(); onOpen(); }}
          className="absolute inset-0 block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <img src={thumbUrl(image, size)} alt={name} className="h-full w-full object-cover" loading="lazy" decoding="async" />
        </button>
      ) : (
        <img src={thumbUrl(image, size)} alt={name} className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" />
      )}
      <div className="pointer-events-none absolute top-2 right-2">
        <RarityBadge rarity={rarity} plain className="feed-card-rarity" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/85 via-foreground/35 to-transparent p-2.5 pt-10">
        <p className="flex items-baseline gap-1 text-xs font-display font-bold leading-tight text-background">
          <span className="min-w-0 truncate">{name}</span>
          {isShiny && <ShinyMark className="shrink-0 text-[11px]" />}
          {frameless && <CollectorEditionMark className="collector-mark--tile shrink-0 text-[10px]" />}
        </p>
      </div>
      {children}
    </div>
  );
}