import { useNavigate } from 'react-router-dom';
import InlineLoader from '@/components/InlineLoader';
import { useTranslation } from 'react-i18next';
import { foxPhoto as contestFox } from '@/assets/mascot';
import contestFoxStill from '@/assets/learning/fox-photo-still.webp';
import { Button } from '@/components/ui/button';
import ContestTile from '@/components/social/ContestTile';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';
import { Check, Camera } from 'lucide-react';

export interface MyContestEntry {
  capture_id: string;
  image_url: string;
  animal_name: string;
  rarity: string;
  is_shiny?: boolean;
}

export interface EligibleWeekCapture {
  id: string;
  image_url: string;
  animal_name: string;
  rarity: string;
  is_shiny?: boolean;
}

interface ContestParticipateViewProps {
  myEntry: MyContestEntry | null;
  latestWinnerImage?: string;
  weekCaptures: EligibleWeekCapture[] | null;
  changing: boolean;
  busy: boolean;
  onToggleChanging: () => void;
  onSubmit: (captureId: string) => void;
  onReplace: (captureId: string) => void;
  onWithdraw: () => void;
  onOpenCapture: (preview: { id: string; name: string; image: string; rarity: string; isShiny?: boolean }) => void;
}

export default function ContestParticipateView({
  myEntry,
  weekCaptures,
  changing,
  busy,
  onToggleChanging,
  onSubmit,
  onReplace,
  onWithdraw,
  onOpenCapture,
}: ContestParticipateViewProps) {
  const { t } = useTranslation();
  const { speciesName } = useSpeciesName();
  const navigate = useNavigate();

  const eligible = weekCaptures ?? [];

  return (
    <section className="px-4 pb-4">
      {myEntry && !changing ? (
        <div className="mx-auto max-w-sm">
          <div className="mb-4 flex items-center justify-center gap-1.5 text-xs font-display font-bold text-primary">
            <Check className="h-4 w-4" strokeWidth={3} />{t('social.contest.entryRegistered')}
          </div>
          <div className="mx-auto w-[74%]">
            <ContestTile image={myEntry.image_url} rarity={myEntry.rarity} name={speciesName(myEntry.animal_name)} isShiny={Boolean(myEntry.is_shiny)}
              onOpen={() => onOpenCapture({ id: myEntry.capture_id, name: myEntry.animal_name, image: myEntry.image_url, rarity: myEntry.rarity, isShiny: Boolean(myEntry.is_shiny) })} />
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">{t('social.contest.voteNextMonday')}</p>
          <div className="mt-5 flex items-center gap-3">
            <Button variant="secondary" onClick={onToggleChanging} disabled={busy} className="h-11 flex-1 rounded-2xl font-bold">
              {t('social.contest.change')}
            </Button>
            <Button variant="ghost" onClick={onWithdraw} disabled={busy} className="h-11 flex-1 rounded-2xl text-muted-foreground">
              {t('social.contest.withdraw')}
            </Button>
          </div>
        </div>
      ) : weekCaptures === null ? (
        <InlineLoader label={t('social.common.loading')} />
      ) : eligible.length === 0 ? (
        <div className="relative flex flex-col items-center px-3 pt-4 text-center">
          <div aria-hidden="true" className="pointer-events-none absolute top-8 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
          <picture aria-hidden="true" className="relative">
            <source media="(prefers-reduced-motion: reduce)" srcSet={contestFoxStill} />
            <img src={contestFox} alt="" width={196} height={196} className="fox-fur h-[196px] w-[196px] object-contain" />
          </picture>
          <h3 className="mt-3 text-2xl font-display font-extrabold tracking-tight text-foreground">{t('social.contest.simpleEntryTitle')}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{t('social.contest.simpleEntryHint')}</p>
          <Button size="lg" onClick={() => navigate('/capture')} className="game-button mt-7 h-12 w-full gap-2 text-sm">
            <Camera className="h-4 w-4" />{t('social.contest.pitchCta')}
          </Button>
          {changing && <Button variant="ghost" onClick={onToggleChanging} className="mt-3">{t('social.contest.cancel')}</Button>}
        </div>
      ) : (
        <div>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-display font-bold text-foreground">{t('social.contest.pickTitle')}</h3>
            {changing && <Button variant="ghost" size="sm" onClick={onToggleChanging} disabled={busy}>{t('social.contest.cancel')}</Button>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {eligible.map((c) => (
              <button key={c.id} type="button" disabled={busy}
                onClick={() => { hapticTap(); myEntry ? onReplace(c.id) : onSubmit(c.id); }}
                className="text-left transition-transform active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none">
                <ContestTile image={c.image_url} rarity={c.rarity} name={speciesName(c.animal_name)} isShiny={Boolean(c.is_shiny)} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
