import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { recapYearFor } from '@/lib/yearRecap';
import { useYearRecap } from './useYearRecap';
import YearRecapStories from './YearRecapStories';

/** Carte « Mon année avec Faunex » en tête de Mon Faunex (1er décembre → 15 janvier). */
const YearRecapCard = ({ userId }: { userId?: string }) => {
  const { t } = useTranslation();
  const year = recapYearFor(new Date());
  const { data } = useYearRecap(userId, year);
  const [open, setOpen] = useState(false);
  if (!year || !data || data.recap.species === 0) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="relative mb-4 flex w-full items-center gap-4 overflow-hidden rounded-3xl p-5 text-left active:scale-[0.99] transition-transform"
        style={{ background: '#0f3d2e', color: '#f4f1e6' }}>
        <span aria-hidden className="absolute -right-10 -top-12 h-36 w-52 rounded-[50%]" style={{ background: '#b6f36a', opacity: 0.35 }} />
        <span aria-hidden className="absolute -bottom-14 right-16 h-28 w-40 rounded-[50%]" style={{ background: '#ff6a3d', opacity: 0.35 }} />
        <span className="relative flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-[0.14em] opacity-80">{t('yearRecap.card.eyebrow')}</span>
          <span className="mt-1 block font-display text-xl font-extrabold leading-tight">{t('yearRecap.card.title', { year })}</span>
        </span>
        <span className="relative flex items-center gap-1 rounded-full px-4 py-2 font-display text-sm font-bold" style={{ background: '#b6f36a', color: '#0f2a1f' }}>
          {t('yearRecap.card.cta')} <ChevronRight className="h-4 w-4" />
        </span>
      </button>
      {open && <YearRecapStories recap={data.recap} pioneers={data.pioneers} onClose={() => setOpen(false)} />}
    </>
  );
};

export default YearRecapCard;
