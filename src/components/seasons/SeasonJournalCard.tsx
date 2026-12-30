import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { seasonMomentFor } from '@/lib/seasonJournal';

/** Bandeau « Journal des saisons » : une info nature qui change deux fois par mois. */
const SeasonJournalCard = () => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const moment = seasonMomentFor(new Date());
  const monthDate = new Date(Date.UTC(2024, moment.month, 15));
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'UTC' }).format(monthDate);
  const stamp = new Intl.DateTimeFormat(i18n.language, { month: 'short', timeZone: 'UTC' }).format(monthDate).replace('.', '');
  const period = t(`seasons.${moment.half}`, { month });
  const key = `seasons.moments.${moment.index}`;
  const title = t(`${key}.title`);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-season={moment.season}
        aria-label={t('seasons.open', { title })}
        className="season-card calm-press relative mb-4 flex w-full items-center gap-3 overflow-hidden rounded-2xl px-4 py-3 text-left">
        <span aria-hidden className="season-card-stamp absolute -right-1 -bottom-3 font-display font-extrabold uppercase">{stamp}</span>
        <span className="relative z-10 min-w-0 flex-1">
          <span className="season-card-kicker block truncate">{t('seasons.kicker')} · {period}</span>
          <span className="mt-0.5 block font-display text-[15px] font-bold leading-snug">{title}</span>
        </span>
        <ChevronRight aria-hidden className="relative z-10 h-4 w-4 shrink-0 opacity-70" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-[28px] p-0 pb-8">
          <div data-season={moment.season} className="season-sheet-head relative overflow-hidden rounded-t-[28px] px-5 pb-6 pt-8">
            <span aria-hidden className="season-card-stamp absolute -right-2 -bottom-6 font-display font-extrabold uppercase" data-size="lg">{stamp}</span>
            <p className="season-card-kicker relative z-10">{t('seasons.kicker')} · {period}</p>
            <SheetTitle className="relative z-10 mt-2 pr-8 text-left font-display text-2xl font-extrabold leading-tight text-inherit">{title}</SheetTitle>
          </div>
          <div className="space-y-5 px-5 pt-5">
            <p className="text-[15px] leading-relaxed text-foreground">{t(`${key}.body`)}</p>
            <div>
              <p className="calm-kicker">{t('seasons.tipLabel')}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`${key}.tip`)}</p>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default SeasonJournalCard;
