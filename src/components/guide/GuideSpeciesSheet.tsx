import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight, Crown, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import InlineLoader from '@/components/InlineLoader';
import CategoryChipIcon from '@/components/CategoryChipIcon';
import { RarityBadge } from '@/components/RarityBadge';
import { bestPeriod, fetchGuideSpecies, type GuideSpeciesDetail, type GuideStatus } from '@/lib/localGuide';
import { gridThumbUrl } from '@/lib/imageUrl';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';

interface Props {
  name: string | null;
  origin: [number, number];
  onClose: () => void;
  onShowSpots: (detail: GuideSpeciesDetail) => void;
}

const TONE: Record<GuideStatus, 'yes' | 'maybe' | 'no'> = {
  frequent: 'yes', seen: 'yes', possible: 'maybe', absent: 'no', domestic: 'no', unknown: 'no',
};

/** « Cet animal vit-il ici, et quand le voir ? » */
export const GuideSpeciesSheet = ({ name, origin, onClose, onShowSpots }: Props) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { speciesName } = useSpeciesName();
  const { data: d, isLoading, isError } = useQuery({
    queryKey: ['guide-species', name, origin[0], origin[1]],
    queryFn: () => fetchGuideSpecies(name!, origin),
    enabled: !!name,
    staleTime: 5 * 60_000,
  });

  const monthName = (i: number, style: 'long' | 'narrow' = 'long') => new Date(2024, i, 1).toLocaleDateString(i18n.language, { month: style });
  const thisMonth = new Date().getMonth();
  const peak = Math.max(1, ...(d?.months ?? []));
  const period = d ? bestPeriod(d.months) : null;
  const periodLabel = !period ? null
    : period === 'year' ? t('map.guide.bestYear')
    : period.from === period.to ? t('map.guide.bestOne', { month: monthName(period.from) })
    : t('map.guide.best', { from: monthName(period.from), to: monthName(period.to) });

  const lastSeen = (() => {
    if (!d?.last_seen) return null;
    const days = Math.max(0, Math.round((Date.now() - new Date(d.last_seen).getTime()) / 86_400_000));
    if (days === 0) return t('map.guide.lastSeenToday');
    if (days <= 60) return t('map.guide.lastSeenDays', { count: days });
    return t('map.guide.lastSeenDate', { date: new Date(d.last_seen).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }) });
  })();

  return (
    <Sheet open={!!name} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[86vh] overflow-y-auto z-[1200] rounded-t-[28px] duration-500 data-[state=open]:ease-[cubic-bezier(0.22,1,0.36,1)]">
        <div className="mx-auto -mt-2 mb-3 h-1.5 w-10 rounded-full bg-muted" aria-hidden />
        <SheetHeader>
          <div className="flex items-center gap-3 text-left">
            <span className="guide-art h-16 w-16 shrink-0">
              {d?.image_url
                ? <img src={gridThumbUrl(d.image_url)} alt="" className="h-full w-full object-cover" />
                : <CategoryChipIcon category={d?.category || ''} />}
            </span>
            <span className="min-w-0 flex-1">
              <SheetTitle className="font-display text-left text-[19px] leading-tight">{name ? speciesName(name) : ''}</SheetTitle>
              {d?.scientific_name && <span className="mt-0.5 block truncate text-[12px] italic text-muted-foreground">{d.scientific_name}</span>}
              {d?.rarity && <RarityBadge rarity={d.rarity} plain className="mt-1" />}
            </span>
          </div>
        </SheetHeader>

        {isLoading && <InlineLoader label={t('social.common.loading')} className="py-12" />}
        {(isError || (!isLoading && !d)) && <p className="py-8 text-center text-[13px] text-muted-foreground">{t('map.guide.error')}</p>}

        {d && (
          <>
            <div className="guide-verdict mt-5" data-tone={TONE[d.status]} data-testid="guide-verdict">
              <p className="guide-verdict-title">{t(`map.guide.status.${d.status}`)}</p>
              <p className="calm-note mt-1">
                {d.observations > 0
                  ? [t('map.guide.seenSummary', { count: d.observations, km: d.radius_km }), lastSeen].filter(Boolean).join(' · ')
                  : t(`map.guide.statusNote.${d.status}`, { km: d.radius_km, defaultValue: '' })}
              </p>
            </div>

            {periodLabel && (
              <div className="mt-6">
                <p className="calm-kicker">{t('map.guide.when')}</p>
                <p className="calm-title mt-1">{periodLabel}</p>
                <div className="guide-seasons mt-3" role="img" aria-label={periodLabel}>
                  {d.months.map((n, i) => (
                    <div key={i} className="guide-season" data-now={i === thisMonth || undefined}>
                      <span className="guide-season-bar"><i style={{ height: `${n ? Math.max(10, (n / peak) * 100) : 0}%` }} /></span>
                      <span className="guide-season-label">{monthName(i, 'narrow')}</span>
                    </div>
                  ))}
                </div>
                {d.months_scope !== 'region' && <p className="mt-2 text-[11px] text-muted-foreground">{t(`map.guide.scope.${d.months_scope}`)}</p>}
              </div>
            )}

            {d.spot_count > 0 && (
              <div className="mt-6">
                <p className="calm-kicker">{t('map.guide.where')}</p>
                <button
                  type="button"
                  data-testid="guide-spots"
                  onClick={() => { hapticTap(); if (d.spots_locked) navigate('/premium'); else onShowSpots(d); }}
                  className="calm-press mt-1 flex w-full items-center gap-3 py-3 text-left"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><MapPin className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[14px] font-bold text-foreground">{t('map.guide.spots', { count: d.spot_count })}</span>
                    <span className="block text-[12px] text-muted-foreground">{t(d.spots_locked ? 'map.guide.spotsPremium' : 'map.guide.showSpots')}</span>
                  </span>
                  {d.spots_locked
                    ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber/15 px-2.5 py-1 font-display text-[11px] font-bold text-amber-dark"><Crown className="h-3.5 w-3.5" />Premium</span>
                    : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
                </button>
              </div>
            )}

            <div className="mt-5 flex items-center gap-2 border-t border-border/70 pt-4">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${d.mine ? 'bg-primary text-primary-foreground' : 'border border-dashed border-muted-foreground/50'}`}>
                {d.mine && <Check className="h-3 w-3" strokeWidth={3.5} />}
              </span>
              <span className="flex-1 text-[13px] font-display font-semibold text-foreground">{t(d.mine ? 'map.guide.inBestiary' : 'map.guide.notInBestiary')}</span>
              <button type="button" onClick={() => navigate(`/home?tab=categories&q=${encodeURIComponent(d.name)}`)} className="calm-press flex items-center gap-0.5 text-[13px] font-display font-bold text-primary">
                {t('map.guide.openSheet')}<ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
