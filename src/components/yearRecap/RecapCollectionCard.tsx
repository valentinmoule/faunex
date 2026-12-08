import HolographicCard from '@/components/HolographicCard';
import RarityBadge from '@/components/RarityBadge';
import { RARITY_FX, normalizeRarity } from '@/data/mockData';
import { gridThumbUrl } from '@/lib/imageUrl';
import type { RecapSpecies } from '@/lib/yearRecap';

/** Same frame, photo, caption and holo layers as the species detail card. */
const RecapCollectionCard = ({ species, name, frozen = false }: {
  species: RecapSpecies; name: (n: string) => string; frozen?: boolean;
}) => {
  const rarity = normalizeRarity(species.rarity);
  const finish = RARITY_FX[rarity];
  const glass = finish === 'gold' ? 'detail-gold-glass' : finish === 'silver' ? 'detail-silver-glass' : rarity === 'rare' ? 'detail-rare-glass' : null;
  return (
    <HolographicCard rarity={rarity} paused={frozen} trackTouch={!frozen}
      className={`recap-collection-card relative mx-auto aspect-[4/5] shrink-0 rounded-[1.75rem] ${frozen ? 'recap-wall-card' : ''}`}>
      <div className={`holo-frame holo-frame--${rarity.replace(/_/g, '-')} relative h-full w-full overflow-hidden rounded-[1.75rem]`}>
        <div className="recap-card-rarity pointer-events-none absolute right-[14px] top-[14px] z-20">
          <RarityBadge rarity={rarity} plain className="rarity-badge--card" />
        </div>
        <div className="relative h-full w-full overflow-hidden rounded-[1.25rem]">
          <img src={gridThumbUrl(species.image)} alt={name(species.name)} loading="eager" decoding="async"
            draggable={false} className="pointer-events-none h-full w-full select-none object-cover" />
          {glass && <div className={glass} />}
          <div className="recap-card-caption pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 pr-4 pt-10">
            <p className="font-display text-base font-bold leading-tight">{name(species.name)}</p>
            {species.scientificName && <p className="mt-0.5 font-body text-[11px] italic leading-tight opacity-85">{species.scientificName}</p>}
          </div>
        </div>
      </div>
    </HolographicCard>
  );
};

export default RecapCollectionCard;