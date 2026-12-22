import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';

/** Public GBIF observations, not a claim about a species' native range. */
export default function HabitatMap({ scientificName }: { scientificName?: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const { data: key } = useQuery({
    queryKey: ['habitat-map-taxon', scientificName],
    enabled: Boolean(scientificName),
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(`https://api.gbif.org/v1/species/match?${new URLSearchParams({ name: scientificName!, strict: 'true', kingdom: 'Animalia' })}`, { signal });
      if (!response.ok) return null;
      const taxon = await response.json();
      // No guessed genus, family or fuzzy match for a species map.
      return taxon.matchType === 'EXACT' && taxon.rank === 'SPECIES' && taxon.kingdom === 'Animalia'
        ? taxon.acceptedUsageKey || taxon.usageKey : null;
    },
  });
  if (!key || failed) return null;
  return (
    <figure className="overflow-hidden rounded-2xl bg-muted/30" aria-label={t('capture.detail.map.observations')}>
      <div className="flex aspect-[2/1] overflow-hidden" role="img" aria-label={t('capture.detail.map.observations')}>
        {[0, 1].map((x) => (
          <div key={x} className="relative w-1/2 h-full">
            <img src={`https://tile.gbif.org/4326/omt/0/${x}/0@1x.png?style=gbif-light`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="absolute inset-0 w-full h-full" />
            <img src={`https://api.gbif.org/v2/map/occurrence/density/0/${x}/0@1x.png?srs=EPSG:4326&taxonKey=${key}&style=green.point`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="absolute inset-0 w-full h-full" />
          </div>
        ))}
      </div>
      <figcaption className="flex flex-wrap justify-between gap-1 px-3 py-2 text-[10px] text-muted-foreground">
        <span>{t('capture.detail.map.observations')}</span><span>GBIF · © OpenStreetMap</span>
      </figcaption>
    </figure>
  );
}