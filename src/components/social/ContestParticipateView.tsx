import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { foxPhoto as contestFox } from '@/assets/mascot';
import contestFoxStill from '@/assets/learning/fox-photo-still.webp';
import { Button } from '@/components/ui/button';
import ContestTile from '@/components/social/ContestTile';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';
import { thumbUrl } from '@/lib/imageUrl';

export interface MyContestEntry {
  capture_id: string;
  image_url: string;
  animal_name: string;
  rarity: string;
}

export interface EligibleWeekCapture {
  id: string;
  image_url: string;
  animal_name: string;
  rarity: string;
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
  onOpenCapture: (preview: { id: string; name: string; image: string; rarity: string }) => void;
}

export default function ContestParticipateView({
  myEntry,
  latestWinnerImage,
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
  const showPicker = !myEntry || changing;

  return (
    <section className="px-4 space-y-5">
      <div className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground shadow-lg">
        {latestWinnerImage && (
          <img src={thumbUrl(latestWinnerImage)} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-150 object-cover opacity-25 blur-2xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/70 via-primary/85 to-primary" aria-hidden />
        <div className="relative p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-primary-foreground/15 px-2.5 py-1 text-[11px] font-display font-bold uppercase tracking-wide">
              {t('social.contest.myEntryTitle')}
            </span>
            {myEntry && (
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-display font-bold text-accent-foreground">
                {t('social.contest.inTheRunning')}
              </span>
            )}
          </div>

          {!myEntry ? (
            <>
              <h3 className="mt-3 text-xl font-display font-extrabold leading-tight">{t('social.contest.pitchTitle')}</h3>
              <div className="mt-2 flex items-center gap-2">
                <p className="min-w-0 flex-1 text-sm leading-relaxed text-primary-foreground/90">{t('social.contest.pitchSubtitle')}</p>
                <picture aria-hidden="true">
                  <source media="(prefers-reduced-motion: reduce)" srcSet={contestFoxStill} />
                  <img src={contestFox} alt="" width={104} height={104} className="fox-fur -my-2 h-[104px] w-[104px] shrink-0 object-contain drop-shadow-lg" />
                </picture>
              </div>
            </>
          ) : (
            <div className="mt-4 flex items-center gap-4">
              <div className="w-28 shrink-0">
                <ContestTile
                  image={myEntry.image_url}
                  rarity={myEntry.rarity}
                  name={speciesName(myEntry.animal_name)}
                  onOpen={() => onOpenCapture({ id: myEntry.capture_id, name: myEntry.animal_name, image: myEntry.image_url, rarity: myEntry.rarity })}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2.5">
                <p className="truncate text-lg font-display font-extrabold">{speciesName(myEntry.animal_name)}</p>
                <p className="text-xs text-primary-foreground/85">{t('social.contest.myEntryHint')}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={onToggleChanging} disabled={busy}>
                    {changing ? t('social.contest.cancel') : t('social.contest.change')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onWithdraw} disabled={busy} className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                    {t('social.contest.withdraw')}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showPicker && (
        <div className="space-y-3">
          <h3 className="text-sm font-display font-bold text-foreground">{t('social.contest.pickInline')}</h3>
          {weekCaptures === null ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('social.common.loading')}</p>
          ) : eligible.length === 0 ? (
            <div className="space-y-3 py-4 text-center">
              <p className="text-sm text-muted-foreground">{t('social.contest.pickEmpty')}</p>
              <Button size="lg" onClick={() => navigate('/capture')} className="game-button w-full text-base">
                {t('social.contest.pitchCta')}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {eligible.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={busy}
                  onClick={() => { hapticTap(); myEntry ? onReplace(c.id) : onSubmit(c.id); }}
                  className="text-left transition-transform active:scale-[0.97]"
                >
                  <ContestTile image={c.image_url} rarity={c.rarity} name={speciesName(c.animal_name)} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="border-t border-border pt-4 space-y-1.5">
        <h3 className="text-sm font-display font-bold text-foreground">{t('social.contest.rewardsTitle')}</h3>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CollectorEditionMark className="shrink-0 text-xs" />
          <span>{t('social.contest.rewardEffect')}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {t('social.contest.rewardBadge', { badge: t('social.contest.badge') })}
        </p>
      </div>
    </section>
  );
}