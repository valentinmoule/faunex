import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Plus, Vote } from 'lucide-react';
import { thumbUrl } from '@/lib/imageUrl';
import { hapticTap } from '@/lib/haptics';
import type { ContestOverview, ContestPanel } from '@/hooks/usePhotoContest';

const RailButton = ({ label, onClick, dot, gold, children }: { label: string; onClick: () => void; dot?: boolean; gold?: boolean; children: ReactNode }) => (
  <button type="button" onClick={() => { hapticTap(); onClick(); }} className="group flex w-[82px] shrink-0 flex-col items-center gap-1.5 press">
    <span className={`relative flex h-[68px] w-[68px] items-center justify-center rounded-full p-[3px] ${gold ? 'contest-rail-gold' : 'bg-border'}`}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-background bg-card">{children}</span>
      {dot && <span aria-hidden className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-destructive ring-2 ring-background" />}
    </span>
    <span className="line-clamp-2 max-w-full text-center text-[12px] font-display font-semibold leading-tight text-foreground">{label}</span>
  </button>
);

/**
 * Rangée de pastilles en tête du fil : participer au prochain concours,
 * voter pour la capture de la semaine, revoir les photos primées.
 */
export default function ContestRail({ overview, onOpen }: { overview?: ContestOverview; onOpen: (panel: ContestPanel) => void }) {
  const { t } = useTranslation();
  const entry = overview?.myEntry;
  const ballot = overview?.ballot ?? [];
  const winner = overview?.winners[0];
  const canVote = ballot.some((e) => !e.is_mine) && !ballot.some((e) => e.voted_for);

  return (
    <nav aria-label={t('social.contest.voteTitle')} className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 pt-3">
      <RailButton label={entry ? t('social.contest.railEntered') : t('social.contest.railEnter')} onClick={() => onOpen('entry')}>
        {entry ? (
          <span className="relative h-full w-full">
            <img src={thumbUrl(entry.image_url, 200)} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
            <span className="absolute inset-0 flex items-center justify-center bg-foreground/30"><Check className="h-6 w-6 text-background" strokeWidth={3} /></span>
          </span>
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-primary text-primary-foreground"><Plus className="h-8 w-8" strokeWidth={2.75} /></span>
        )}
      </RailButton>
      <RailButton label={t('social.contest.vote')} onClick={() => onOpen('vote')} dot={canVote}>
        <span className="flex h-full w-full items-center justify-center bg-chip-all"><Vote className="h-7 w-7 text-foreground" strokeWidth={2.25} /></span>
      </RailButton>
      {winner && (
        <RailButton label={t('social.contest.railWinners')} onClick={() => onOpen('winners')} gold>
          <img src={thumbUrl(winner.image_url, 200)} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
        </RailButton>
      )}
    </nav>
  );
}
