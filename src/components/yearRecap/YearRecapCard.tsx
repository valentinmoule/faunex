import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { recapYearFor } from '@/lib/yearRecap';
import { useYearRecap } from './useYearRecap';
import YearRecapStories, { RecapFox } from './YearRecapStories';
import { recapMascot } from './artwork';

/** Carte « Mon année avec Faunex » en tête de Mon Faunex (1er décembre → 15 janvier). */
const YearRecapCard = ({ userId }: { userId?: string }) => {
  const { t } = useTranslation();
  const year = recapYearFor(new Date());
  const { data } = useYearRecap(userId, year);
  const [open, setOpen] = useState(false);
  const mascot = recapMascot('intro');
  if (!year || !data || data.recap.species === 0) return null;
  return (
    <>
      <Button variant="ghost" type="button" onClick={() => setOpen(true)}
        aria-label={t('yearRecap.card.title', { year })}
        className="recap-entry group relative mb-4 block h-auto w-full overflow-hidden rounded-lg p-5 text-left whitespace-normal">
        <span aria-hidden className="recap-entry-rays absolute inset-0 pointer-events-none" />
        <span aria-hidden className="recap-entry-year absolute right-3 top-1 font-display text-6xl font-extrabold">{year}</span>
        {mascot && <span aria-hidden className="recap-entry-mascot absolute bottom-2 right-0 pointer-events-none"><RecapFox src={mascot} /></span>}
        <span aria-hidden className="recap-entry-spark absolute right-8 top-20 text-xl">✦</span>
        <span className="relative z-10 flex min-h-[164px] w-[62%] flex-col items-start justify-between gap-5">
          <span className="block font-display text-2xl font-extrabold leading-tight">{t('yearRecap.card.title', { year })}</span>
          <span className="flex flex-col items-start gap-3">
            <span className="recap-entry-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold"><Play className="h-4 w-4" fill="currentColor" />{t('yearRecap.card.cta')}<ArrowUpRight className="h-4 w-4" /></span>
            <span className="block text-[10px] font-medium leading-snug opacity-80">{t('yearRecap.card.eyebrow')}</span>
          </span>
        </span>
      </Button>
      {open && <YearRecapStories recap={data.recap} pioneers={data.pioneers} onClose={() => setOpen(false)} />}
    </>
  );
};

export default YearRecapCard;
