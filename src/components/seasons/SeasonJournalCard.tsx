import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { deviceSeasonZone, seasonJournalVisible, seasonMomentFor, type Season } from '@/lib/seasonJournal';
import { recapYearFor } from '@/lib/yearRecap';
import { useYearRecap } from '@/components/yearRecap/useYearRecap';
import { foxPeek } from '@/assets/mascot';
import { useSeasonJournalPref } from '@/hooks/useSeasonJournalPref';
import sceneWinter from '@/assets/seasons/scene-winter.webp';
import sceneSpring from '@/assets/seasons/scene-spring.webp';
import sceneSummer from '@/assets/seasons/scene-summer.webp';
import sceneAutumn from '@/assets/seasons/scene-autumn.webp';

const SCENES: Record<Season, string> = { winter: sceneWinter, spring: sceneSpring, summer: sceneSummer, autumn: sceneAutumn };

/** Flocons, pétales, lucioles ou feuilles : position (%), taille (px), durée et avance (s), dérive (px). */
const AIR = [
  [6, 5, 9, -1, 14], [17, 7, 12, -7, -10], [29, 4, 8, -4, 18], [41, 6, 11, -9, -16], [52, 5, 10, -2, 12],
  [63, 7, 13, -11, -8], [72, 4, 9, -6, 20], [81, 6, 12, -3, -14], [90, 5, 10, -8, 10], [96, 4, 8, -5, -6],
].map(([x, size, time, delay, sway], i) => ({
  '--x': `${x}%`, '--y': `${12 + ((i * 37) % 70)}%`, '--s': `${size}px`, '--t': `${time}s`, '--d': `${delay}s`, '--sway': `${sway}px`,
} as CSSProperties));

const Air = () => (
  <span aria-hidden className="season-air">{AIR.map((style, i) => <i key={i} style={style} />)}</span>
);

const Fox = () => (
  <span aria-hidden className="season-fox-peek">
    <span className="funfact-fox">
      <img src={foxPeek} alt="" width={360} height={324} decoding="async" draggable={false} />
      <svg className="funfact-lids" viewBox="0 0 360 324">
        {[[133, 157.5], [243.7, 182.5]].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="17" />
            <path d={`M${x - 11} ${y + 1} Q${x} ${y + 9} ${x + 11} ${y + 1}`} />
          </g>
        ))}
      </svg>
    </span>
  </span>
);

/** « Journal des saisons » : une fenêtre sur la saison, dont l'info nature change deux fois par mois. Masquée si l'explorateur l'a coupée dans ses paramètres, et tant que « Mon année avec Faunex » est affichée. */
const SeasonJournalCard = ({ userId }: { userId?: string }) => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const { shown } = useSeasonJournalPref(userId);
  const recapYear = recapYearFor(new Date());
  const recap = useYearRecap(userId, recapYear);
  const recapSpecies = recap.data ? recap.data.recap.species : recap.isError || !userId ? null : undefined;
  const moment = seasonMomentFor(new Date(), deviceSeasonZone());
  const monthDate = new Date(Date.UTC(2024, moment.month, 15));
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'UTC' }).format(monthDate);
  const period = t(`seasons.${moment.half}`, { month });
  const key = `seasons.${moment.set}.${moment.contentIndex}`;
  const title = t(`${key}.title`);
  const scene = SCENES[moment.season];
  if (!shown || !seasonJournalVisible(recapYear, recapSpecies)) return null;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-season={moment.season} data-zone={moment.zone}
        aria-label={t('seasons.open', { title })}
        className="season-window calm-press relative mb-4 block w-full overflow-hidden text-left">
        <img aria-hidden src={scene} alt="" className="season-scene" width={1190} height={510} decoding="async" draggable={false} />
        <span aria-hidden className="season-shade" />
        <Air />
        <Fox />
        <span className="season-window-text relative z-10 flex flex-col justify-center">
          <span className="season-kicker flex items-center gap-1">
            <span className="truncate">{t('seasons.kicker')} · {period}</span>
            <ChevronRight aria-hidden className="h-3 w-3 shrink-0" strokeWidth={3} />
          </span>
          <span className="season-title mt-1 font-display">{title}</span>
        </span>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-[28px] p-0 pb-8">
          <div data-season={moment.season} className="season-window season-sheet-head relative overflow-hidden">
            <img aria-hidden src={scene} alt="" className="season-scene" width={1190} height={510} decoding="async" draggable={false} />
            <span aria-hidden className="season-shade" />
            <Air />
            <Fox />
            <div className="season-sheet-text relative z-10">
              <p className="season-kicker">{t('seasons.kicker')} · {period}</p>
              <SheetTitle className="season-sheet-title mt-2 text-left font-display text-inherit">{title}</SheetTitle>
            </div>
          </div>
          <div className="space-y-5 px-5 pt-5">
            <p className="text-[15px] leading-relaxed text-foreground">{t(`${key}.body`)}</p>
            <div>
              <p className="calm-kicker">{t('seasons.tipLabel')}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`${key}.tip`)}</p>
            </div>
            <p className="ds-meta" data-testid="season-zone">{t(`seasons.zones.${moment.zone}`)}</p>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default SeasonJournalCard;
