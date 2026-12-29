import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import InlineLoader from '@/components/InlineLoader';
import { RarityBadge } from '@/components/RarityBadge';
import { fetchAtlasCellDetail, hexPolygon } from '@/lib/atlas';
import { getCategoryIcon } from '@/lib/bestiary';
import { fetchZoneSpecies } from '@/lib/zoneSpecies';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';

export interface AtlasSelection { q: number; r: number; size: number }

interface Props {
  cell: AtlasSelection | null;
  onClose: () => void;
}

const EXPECTED_LIMIT = 12;

/** Inventaire d'une maille : ce que la communauté a confirmé, ce qui reste à confirmer. */
export const AtlasCellSheet = ({ cell, onClose }: Props) => {
  const { t, i18n } = useTranslation();
  const { speciesName } = useSpeciesName();

  const detail = useQuery({
    queryKey: ['atlas-cell', cell?.q, cell?.r, cell?.size],
    queryFn: () => fetchAtlasCellDetail(cell!.q, cell!.r, cell!.size),
    enabled: !!cell,
    staleTime: 5 * 60_000,
  });
  const expected = useQuery({
    queryKey: ['atlas-expected', cell?.q, cell?.r, cell?.size],
    queryFn: ({ signal }) => fetchZoneSpecies([hexPolygon(cell!.q, cell!.r, cell!.size)], signal, EXPECTED_LIMIT),
    enabled: !!cell,
    staleTime: 30 * 60_000,
    retry: false,
  });

  const d = detail.data;
  const confirmed = new Set((d?.species ?? []).map((s) => s.name.trim().toLowerCase()));
  const toConfirm = (expected.data ?? []).filter((s) => !confirmed.has(s.name.trim().toLowerCase())).slice(0, 5);
  const peak = Math.max(1, ...(d?.months ?? []));
  const thisMonth = new Date().getMonth();
  const monthLetter = (i: number) => new Date(2024, i, 1).toLocaleDateString(i18n.language, { month: 'narrow' });

  return (
    <Sheet open={!!cell} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto z-[1200] rounded-t-[28px] duration-500 data-[state=open]:ease-[cubic-bezier(0.22,1,0.36,1)]">
        <div className="mx-auto -mt-2 mb-2 h-1.5 w-10 rounded-full bg-muted" aria-hidden />
        <SheetHeader>
          <p className="calm-kicker text-left">{t('map.atlas.kicker')}</p>
          <SheetTitle className="font-display text-left">{d?.place || t('map.atlas.cellTitle')}</SheetTitle>
        </SheetHeader>

        {detail.isLoading && <InlineLoader label={t('social.common.loading')} className="py-10" />}
        {detail.isError && <p className="text-[13px] text-muted-foreground py-6 text-center">{t('map.atlas.error')}</p>}

        {d && (
          <>
            <dl className="mt-4 grid grid-cols-3 gap-2" data-testid="atlas-figures">
              {([['species', d.species_total], ['observations', d.observations], ['explorers', d.explorers]] as const).map(([key, value]) => (
                <div key={key}>
                  <dd className="font-display text-[26px] leading-none font-extrabold tracking-tight tabular-nums text-foreground">{value}</dd>
                  <dt className="mt-1 text-[11px] text-muted-foreground">{t(`map.atlas.figures.${key}`, { count: value })}</dt>
                </div>
              ))}
            </dl>

            {d.species_total > 0 && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-[12px] font-display font-bold">
                  <span className="text-foreground">{t('map.atlas.mine', { got: d.mine, total: d.species_total })}</span>
                  <span className="text-primary tabular-nums">{Math.round((d.mine / d.species_total) * 100)} %</span>
                </div>
                <div className="calm-gauge mt-1.5"><i style={{ width: `${(d.mine / d.species_total) * 100}%` }} /></div>
              </div>
            )}

            <div className="mt-5">
              <p className="calm-kicker">{t('map.atlas.seasons')}</p>
              <div className="atlas-seasons mt-2" role="img" aria-label={t('map.atlas.seasons')}>
                {d.months.map((n, i) => (
                  <div key={i} className="atlas-season" data-now={i === thisMonth || undefined}>
                    <span className="atlas-season-bar"><i style={{ height: `${n ? Math.max(8, (n / peak) * 100) : 0}%` }} /></span>
                    <span className="atlas-season-label">{monthLetter(i)}</span>
                  </div>
                ))}
              </div>
            </div>

            {toConfirm.length > 0 && (
              <div className="mt-5">
                <p className="calm-kicker">{t('map.atlas.toConfirm')} · {toConfirm.length}</p>
                {toConfirm.map((s) => {
                  const Icon = getCategoryIcon(s.category || '');
                  return (
                    <div key={s.scientific_name} className="flex items-center gap-3 py-2.5">
                      <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border border-dashed border-border text-muted-foreground/70"><Icon className="w-5 h-5" /></div>
                      <div className="flex-1 min-w-0">
                        <p className="font-display font-bold text-sm text-foreground/85 truncate">{speciesName(s.name)}</p>
                        <p className="text-[11px] italic text-muted-foreground truncate">{s.scientific_name}</p>
                      </div>
                      <RarityBadge rarity={s.rarity} plain className="shrink-0" />
                    </div>
                  );
                })}
                <p className="text-[10px] text-muted-foreground/80">{t('map.zones.source')}</p>
              </div>
            )}

            <div className="mt-5">
              <p className="calm-kicker">{t('map.atlas.confirmed')} · {d.species_total}</p>
              {d.species.map((s) => {
                const Icon = getCategoryIcon(s.category || '');
                return (
                  <div key={s.name} className="flex items-center gap-3 py-2.5">
                    <div className={`relative w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${s.mine ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground/80'}`}>
                      <Icon className="w-5 h-5" />
                      {s.mine && (
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center ring-2 ring-background">
                          <Check className="w-3 h-3" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-bold text-sm text-foreground truncate">{speciesName(s.name)}</p>
                      <p className="text-[11px] italic text-muted-foreground truncate">{s.scientific_name}</p>
                    </div>
                    <span className="shrink-0 text-[12px] font-display font-bold tabular-nums text-muted-foreground">×{s.observations}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
