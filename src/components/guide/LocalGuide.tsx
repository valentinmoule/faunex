import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight, Crown, Lock, MapPin, Navigation, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import InlineLoader from '@/components/InlineLoader';
import MascotScene from '@/components/MascotScene';
import CategoryChipIcon from '@/components/CategoryChipIcon';
import { RarityBadge } from '@/components/RarityBadge';
import { SectionHeading } from '@/components/PageHeader';
import { foxBinoculars } from '@/assets/mascot';
import { supabase } from '@/integrations/supabase/client';
import { fetchLocalGuide, formatKm, guideSquare, searchGuide, type GuideSpecies } from '@/lib/localGuide';
import { fetchZoneSpecies } from '@/lib/zoneSpecies';
import { categoryLabel, normalizeCategory } from '@/lib/bestiary';
import { gridThumbUrl } from '@/lib/imageUrl';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';

interface RecentSighting {
  animal_name: string | null;
  scientific_name: string | null;
  category: string | null;
  rarity: string;
  distance_km: number;
  seen_at: string;
  sightings: number;
  locked: boolean;
}

interface Props {
  origin: [number, number];
  userId?: string;
  /** Texte de recherche et famille choisie : tenus dans l'adresse par l'écran. */
  query: string;
  onQuery: (value: string) => void;
  category: string;
  onCategory: (value: string) => void;
  /** Bascule entre « autour de moi » et la zone affichée sur la carte, quand les deux diffèrent. */
  originSwitch: 'toMap' | 'toMe' | null;
  onSwitchOrigin: () => void;
  onOpenSpecies: (name: string) => void;
}

const FIRST_ROWS = 12;

/** Guide local : ce qu'on peut observer autour de soi ce mois-ci, et si un animal vit ici. */
export const LocalGuide = ({ origin, userId, query, onQuery, category, onCategory, originSwitch, onSwitchOrigin, onOpenSpecies }: Props) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { speciesName } = useSpeciesName();
  const [showAll, setShowAll] = useState(false);
  const term = query.trim();
  const [debounced, setDebounced] = useState(term);
  useEffect(() => { const id = window.setTimeout(() => setDebounced(term), 250); return () => window.clearTimeout(id); }, [term]);

  const guide = useQuery({
    queryKey: ['local-guide', origin[0], origin[1]],
    queryFn: () => fetchLocalGuide(origin),
    staleTime: 10 * 60_000,
  });
  const search = useQuery({
    queryKey: ['local-guide-search', debounced, origin[0], origin[1]],
    queryFn: () => searchGuide(debounced, origin),
    enabled: debounced.length >= 2,
    staleTime: 5 * 60_000,
  });
  // Observations des derniers jours : la suite est masquée côté serveur hors Premium.
  const recent = useQuery({
    queryKey: ['local-guide-recent', origin[0], origin[1]],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('nearby_sightings', { p_lat: origin[0], p_lng: origin[1], p_radius_km: 30 });
      if (error) throw error;
      return (data ?? []) as RecentSighting[];
    },
    staleTime: 10 * 60_000,
    retry: false,
  });
  // Espèces recensées près d'ici (GBIF) qui manquent encore au Bestiaire de l'explorateur.
  const expected = useQuery({
    queryKey: ['local-guide-expected', origin[0], origin[1], userId],
    queryFn: async ({ signal }) => {
      const zone = await fetchZoneSpecies([guideSquare(origin)], signal, 12);
      if (!zone.length || !userId) return zone.slice(0, 5);
      const { data } = await supabase.from('captures').select('animal_name')
        .eq('user_id', userId).eq('status', 'approved').in('animal_name', zone.map((s) => s.name));
      const owned = new Set((data ?? []).map((c) => (c.animal_name ?? '').trim().toLowerCase()));
      return zone.filter((s) => !owned.has(s.name.trim().toLowerCase())).slice(0, 5);
    },
    staleTime: 30 * 60_000,
    retry: false,
  });

  const g = guide.data;
  const monthName = g ? new Date(2024, g.month - 1, 1).toLocaleDateString(i18n.language, { month: 'long' }) : '';
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    (g?.species ?? []).forEach((s) => { const c = normalizeCategory(s.category || ''); if (c) counts.set(c, (counts.get(c) ?? 0) + 1); });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [g]);
  const activeCategory = categories.includes(category) ? category : '';
  const list = useMemo(() => {
    const rows = (g?.species ?? []).filter((s) => !activeCategory || normalizeCategory(s.category || '') === activeCategory);
    // À trouver d'abord, déjà capturées ensuite ; l'ordre par fréquence est conservé dans chaque groupe.
    return [...rows.filter((s) => !s.mine), ...rows.filter((s) => s.mine)];
  }, [g, activeCategory]);
  const shown = showAll ? list : list.slice(0, FIRST_ROWS);
  const recentRows = recent.data ?? [];
  const lockedCount = recentRows.filter((s) => s.locked).length;

  const ago = (iso: string) => {
    const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 60) return t('premiumFeatures.radar.minutesAgo', { m: mins });
    if (mins < 60 * 24) return t('premiumFeatures.radar.hoursAgo', { h: Math.round(mins / 60) });
    return t('premiumFeatures.radar.daysAgo', { count: Math.round(mins / 1440) });
  };
  const open = (name: string) => { hapticTap(); onOpenSpecies(name); };

  const tile = (s: GuideSpecies) => (
    <button key={s.name} type="button" onClick={() => open(s.name)} className="calm-press flex min-w-0 flex-col text-left" data-testid="guide-tile">
      <span className="guide-art aspect-square w-full">
        {s.image_url ? <img src={gridThumbUrl(s.image_url)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <CategoryChipIcon category={s.category || ''} />}
        {s.mine && <span className="guide-art-check"><Check className="h-3 w-3" strokeWidth={3.5} /></span>}
        {s.rarity && <span className="absolute right-1.5 top-1.5 drop-shadow-sm"><RarityBadge rarity={s.rarity} plain /></span>}
      </span>
      <span className="mt-1.5 line-clamp-2 font-display text-[12.5px] font-bold leading-tight text-foreground">{speciesName(s.name)}</span>
      <span className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">{t('map.guide.seenTimes', { count: s.observations })}</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-lg px-4 pb-[calc(env(safe-area-inset-bottom)+120px)] pt-2" data-testid="local-guide">
      {guide.isLoading && <InlineLoader label={t('social.common.loading')} className="py-24" />}
      {guide.isError && (
        <div className="py-20 text-center">
          <p className="calm-note">{t('map.guide.error')}</p>
          <button type="button" onClick={() => { void guide.refetch(); }} className="calm-press mt-3 font-display text-[13px] font-bold text-primary">{t('map.guide.retry')}</button>
        </div>
      )}

      {g && (
        <>
          <header className="calm-enter flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <p className="calm-kicker flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{g.place ? t('map.guide.around', { place: g.place }) : t('map.guide.aroundYou')} · {g.radius_km} km</span>
              </p>
              <p className="calm-figure mt-2" data-testid="guide-count">{g.species_month}</p>
              <p className="calm-title mt-1">{t('map.guide.monthTitle', { count: g.species_month, month: monthName })}</p>
            </div>
            <MascotScene src={foxBinoculars} className="-mb-1 h-[104px] w-[104px] shrink-0" />
          </header>
          {g.species_month > 0 && (
            <div className="mt-3">
              <div className="calm-gauge"><i style={{ width: `${(g.mine_month / g.species_month) * 100}%` }} /></div>
              <p className="mt-1.5 text-[12px] font-display font-semibold text-muted-foreground tabular-nums">{t('map.guide.mine', { got: g.mine_month, total: g.species_month })}</p>
            </div>
          )}
          {originSwitch && (
            <button type="button" onClick={() => { hapticTap(); onSwitchOrigin(); }} className="calm-press mt-3 flex items-center gap-1.5 font-display text-[13px] font-bold text-primary" data-testid="guide-origin">
              <Navigation className="h-3.5 w-3.5" />{t(originSwitch === 'toMap' ? 'map.guide.useMap' : 'map.guide.useMe')}
            </button>
          )}

          <label className="guide-search mt-5">
            <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={t('map.guide.searchPlaceholder')}
              aria-label={t('map.guide.searchPlaceholder')}
              autoComplete="off"
            />
            {query && (
              <button type="button" onClick={() => onQuery('')} aria-label={t('map.guide.searchClear')} className="calm-press flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-muted-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </label>

          {term.length >= 2 ? (
            <div className="mt-2" data-testid="guide-results">
              {(search.isLoading || debounced !== term) && <InlineLoader label={t('social.common.loading')} className="py-8" />}
              {search.isError && <p className="calm-note py-6 text-center">{t('map.guide.error')}</p>}
              {search.data && debounced === term && search.data.length === 0 && <p className="calm-note py-6 text-center">{t('map.guide.searchEmpty')}</p>}
              {debounced === term && (search.data ?? []).map((s) => (
                <button key={`${s.name}-${s.scientific_name}`} type="button" onClick={() => open(s.name)} className="calm-press flex w-full items-center gap-3 border-b border-border/60 py-2.5 text-left last:border-b-0">
                  <span className="guide-art h-11 w-11 shrink-0"><CategoryChipIcon category={s.category || ''} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-[14px] font-bold text-foreground">{speciesName(s.name)}</span>
                    <span className="block truncate text-[11px] italic text-muted-foreground">{s.scientific_name}</span>
                  </span>
                  {s.observations > 0 && <span className="guide-here">{t('map.guide.seenHere')}</span>}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" />
                </button>
              ))}
            </div>
          ) : (
            <>
              <section className="mt-6">
                <SectionHeading title={t('map.guide.now')} meta={String(list.length)} />
                {categories.length > 1 && (
                  <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
                    {['', ...categories].map((c) => (
                      <button key={c || 'all'} type="button" aria-pressed={activeCategory === c} onClick={() => { hapticTap(); setShowAll(false); onCategory(c); }} className="game-chip h-9 shrink-0 px-3.5 text-[13px]">
                        {c ? categoryLabel(c) : t('map.guide.all')}
                      </button>
                    ))}
                  </div>
                )}
                {list.length === 0 ? (
                  <p className="calm-note py-10 text-center">{t('map.guide.empty')}</p>
                ) : (
                  <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4">{shown.map(tile)}</div>
                )}
                {list.length > shown.length && (
                  <button type="button" onClick={() => { hapticTap(); setShowAll(true); }} className="calm-btn mt-5" data-tone="quiet">{t('map.guide.showAll', { count: list.length })}</button>
                )}
              </section>

              {recentRows.length > 0 && (
                <section className="mt-8" data-testid="guide-recent">
                  <SectionHeading title={t('map.guide.recent')} meta={String(recentRows.length)} />
                  <div className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
                    {recentRows.map((s, i) => (
                      <button key={s.animal_name ?? `locked-${i}`} type="button" onClick={() => { if (s.locked || !s.animal_name) { hapticTap(); navigate('/premium'); } else open(s.animal_name); }} className="calm-press w-[112px] shrink-0 text-left">
                        <span className="guide-art aspect-square w-full">
                          <span className={`block h-full w-full ${s.locked ? 'blur-[5px]' : ''}`}><CategoryChipIcon category={s.category || ''} /></span>
                          {s.locked && <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber text-foreground"><Crown className="h-4 w-4" strokeWidth={2.2} /></span></span>}
                          <span className="absolute right-1.5 top-1.5 drop-shadow-sm"><RarityBadge rarity={s.rarity} plain /></span>
                        </span>
                        {s.locked
                          ? <span className="mt-1.5 flex items-center gap-1 font-display text-[12px] font-semibold text-muted-foreground"><Lock className="h-3 w-3" />{t('premiumFeatures.radar.lockedCard')}</span>
                          : <span className="mt-1.5 line-clamp-2 font-display text-[12.5px] font-bold leading-tight text-foreground">{speciesName(s.animal_name ?? '')}</span>}
                        {!s.locked && <span className="mt-0.5 block text-[11px] text-muted-foreground">{formatKm(s.distance_km)} · {ago(s.seen_at)}</span>}
                      </button>
                    ))}
                  </div>
                  {lockedCount > 0 && (
                    <button type="button" onClick={() => navigate('/premium')} className="calm-btn mt-4" data-tone="reward">
                      <Crown className="h-4 w-4" />{t('premiumFeatures.radar.unlockMore', { count: lockedCount })}
                    </button>
                  )}
                </section>
              )}

              {!!expected.data?.length && (
                <section className="mt-8" data-testid="guide-expected">
                  <SectionHeading title={t('map.guide.toFind')} meta={String(expected.data.length)} />
                  <div className="mt-1">
                    {expected.data.map((s) => (
                      <button key={s.scientific_name} type="button" onClick={() => open(s.name)} className="calm-press flex w-full items-center gap-3 border-b border-border/60 py-2.5 text-left last:border-b-0">
                        <span className="guide-art h-11 w-11 shrink-0"><CategoryChipIcon category={s.category || ''} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-[14px] font-bold text-foreground">{speciesName(s.name)}</span>
                          <span className="block truncate text-[11px] italic text-muted-foreground">{s.scientific_name}</span>
                        </span>
                        <RarityBadge rarity={s.rarity} plain className="shrink-0" />
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" />
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] text-muted-foreground/80">{t('map.zones.source')}</p>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
