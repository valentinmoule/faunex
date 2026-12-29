import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Vote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PremiumAvatar } from '@/components/PremiumAvatar';
import ContestTile from '@/components/social/ContestTile';
import type { BallotEntry } from '@/hooks/usePhotoContest';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';

interface ContestVoteViewProps {
  ballot: BallotEntry[];
  hasVoted: boolean;
  hasEntry: boolean;
  busy: boolean;
  onRequestVote: (entry: BallotEntry) => void;
  onOpenCapture: (preview: { id: string; name: string; image: string; rarity: string }) => void;
  onGoToEnter: () => void;
}

export default function ContestVoteView({
  ballot,
  hasVoted,
  hasEntry,
  busy,
  onRequestVote,
  onOpenCapture,
  onGoToEnter,
}: ContestVoteViewProps) {
  const { t } = useTranslation();
  const { speciesName } = useSpeciesName();
  const navigate = useNavigate();

  const votedEntry = ballot.find((e) => e.voted_for);

  if (ballot.length === 0) {
    return (
      <div className="px-4 py-12 text-center space-y-4">
        <p className="text-sm text-muted-foreground">{t('social.contest.voteEmpty')}</p>
        <Button onClick={onGoToEnter} className="game-button">{t('social.contest.enterNextCta')}</Button>
      </div>
    );
  }

  return (
    <section className="px-4 space-y-4">
      {hasVoted && votedEntry ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/70 px-3.5 py-2.5 text-sm">
          <p className="min-w-0 flex-1 font-medium text-foreground">
            {t('social.contest.votedForBanner', { species: speciesName(votedEntry.animal_name) })}{' '}
            <span className="text-muted-foreground">{t('social.contest.juryDone')}</span>
          </p>
          {!hasEntry && (
            <Button size="sm" variant="secondary" onClick={onGoToEnter} className="shrink-0">
              {t('social.contest.enterNextCta')}
            </Button>
          )}
        </div>
      ) : (
        <p className="text-right text-xs font-display font-semibold text-muted-foreground">
          {t('social.contest.voteCountLabel', { count: ballot.length })}
        </p>
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-5">
        {ballot.map((e) => {
          const author = e.display_name || e.username || t('social.common.anonymous');
          return (
            <article key={e.entry_id} className="min-w-0 flex flex-col">
              <ContestTile
                image={e.image_url}
                rarity={e.rarity}
                name={speciesName(e.animal_name)}
                onOpen={() => onOpenCapture({ id: e.capture_id, name: e.animal_name, image: e.image_url, rarity: e.rarity })}
              >
                {e.voted_for && (
                  <div className="contest-vote-seal pointer-events-none absolute left-2 top-2 flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 border-accent bg-primary text-primary-foreground shadow-md">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </div>
                )}
              </ContestTile>

              <button
                type="button"
                onClick={() => navigate(`/explorer/${e.user_id}/collection`)}
                className="mt-2 flex min-w-0 items-center gap-1.5 text-left"
              >
                <PremiumAvatar avatarUrl={e.avatar_url} name={author} size="sm" />
                <span className="truncate text-xs font-display font-semibold text-foreground hover:underline">{author}</span>
              </button>

              <div className="mt-2">
                {e.is_mine ? (
                  <Button variant="secondary" size="sm" disabled className="w-full text-xs">{t('social.contest.yours')}</Button>
                ) : e.voted_for ? (
                  <Button size="sm" disabled className="w-full gap-1.5 text-xs"><Check className="h-3.5 w-3.5" />{t('social.contest.voted')}</Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={hasVoted || busy}
                    variant={hasVoted ? 'secondary' : 'default'}
                    onClick={() => { hapticTap(); onRequestVote(e); }}
                    className={hasVoted ? 'w-full gap-1.5 text-xs' : 'game-button w-full gap-1.5 text-xs'}
                  >
                    <Vote className="h-3.5 w-3.5" />{t('social.contest.vote')}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
