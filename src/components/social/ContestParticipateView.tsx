import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { foxPhoto as contestFox } from '@/assets/mascot';
import contestFoxStill from '@/assets/learning/fox-photo-still.webp';
import { Button } from '@/components/ui/button';
import ContestTile from '@/components/social/ContestTile';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';
import { Check, ArrowRight } from 'lucide-react';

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
      {!myEntry ? (
        <div className="relative flex items-center gap-3 overflow-hidden rounded-3xl bg-secondary/60 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-display font-extrabold leading-tight text-foreground">{t('social.contest.pitchTitle')}</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t('social.contest.entryRule')}</p>
          </div>
          <picture aria-hidden="true" className="shrink-0">
            <source media="(prefers-reduced-motion: reduce)" srcSet={contestFoxStill} />
            <img src={contestFox} alt="" width={100} height={100} className="fox-fur h-[100px] w-[100px] object-contain" />
          </picture>
        </div>
      ) : (
        <div className="contest-entry-ticket overflow-hidden rounded-3xl border border-primary/15 bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-dashed border-primary/20 px-4 py-3">
            <span className="flex items-center gap-1.5 text-xs font-display font-bold text-primary"><Check className="h-4 w-4" />{t('social.contest.entryRegistered')}</span>
            <span className="text-[11px] font-semibold text-muted-foreground">{t('social.contest.voteNextMonday')}</span>
          </div>
          <div className="flex items-center gap-4 p-4">
            <div className="w-28 shrink-0">
              <ContestTile image={myEntry.image_url} rarity={myEntry.rarity} name={speciesName(myEntry.animal_name)}
                onOpen={() => onOpenCapture({ id: myEntry.capture_id, name: myEntry.animal_name, image: myEntry.image_url, rarity: myEntry.rarity })} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-display font-extrabold leading-snug text-foreground">{speciesName(myEntry.animal_name)}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t('social.contest.inTheRunning')}</p>
              <Button variant="secondary" size="sm" onClick={onToggleChanging} disabled={busy} className="mt-3 w-full rounded-xl font-semibold">
                {changing ? t('social.contest.cancel') : t('social.contest.change')}
              </Button>
              <Button variant="ghost" size="sm" onClick={onWithdraw} disabled={busy} className="mt-1 w-full text-xs text-muted-foreground">
                {t('social.contest.withdraw')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showPicker && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-display font-bold text-foreground">{t('social.contest.pickInline')}</h3><ArrowRight aria-hidden="true" className="h-4 w-4 text-muted-foreground" /></div>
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
        <p className="text-sm text-foreground">
          {t('social.contest.rewardBadge', { badge: t('social.contest.badge') })}
        </p>
      </div>
    </section>
  );
}