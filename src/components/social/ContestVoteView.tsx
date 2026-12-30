import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Vote } from 'lucide-react';
import voteSeal from '@/assets/quests/vote-seal.webp';
import { Button } from '@/components/ui/button';
import { PremiumAvatar } from '@/components/PremiumAvatar';
import ContestTile from '@/components/social/ContestTile';
import type { BallotEntry } from '@/hooks/usePhotoContest';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { hapticTap } from '@/lib/haptics';

interface ContestVoteViewProps {
  ballot: BallotEntry[];
  hasVoted: boolean;
  busy: boolean;
  onRequestVote: (entry: BallotEntry) => void;
  onOpenCapture: (preview: { id: string; name: string; image: string; rarity: string; isShiny?: boolean }) => void;
}

export default function ContestVoteView({
  ballot,
  hasVoted,
  busy,
  onRequestVote,
  onOpenCapture,
}: ContestVoteViewProps) {
  const { t } = useTranslation();
  const { speciesName } = useSpeciesName();
  const navigate = useNavigate();

  const votedEntry = ballot.find((e) => e.voted_for);

  if (ballot.length === 0) {
    return (
      <div className="px-4 py-12 text-center space-y-4">
        <p className="text-sm text-muted-foreground">{t('social.contest.voteEmpty')}</p>
      </div>
    );
  }

  return (
    <section className="px-4 space-y-4">
      {hasVoted && votedEntry ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-primary bg-secondary/50 px-3.5 py-2.5 text-sm">
          <p className="min-w-0 flex-1 font-medium text-foreground">
            {t('social.contest.votedForBanner', { species: speciesName(votedEntry.animal_name) })}{' '}
            <span className="text-muted-foreground">{t('social.contest.juryDone')}</span>
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-x-2 gap-y-5">
        {ballot.map((e) => {
          const author = e.display_name || e.username || t('social.common.anonymous');
          return (
            <article key={e.entry_id} className={`min-w-0 flex flex-col transition-opacity ${hasVoted && !e.voted_for ? 'opacity-75' : ''}`}>
              <ContestTile
                image={e.image_url}
                rarity={e.rarity}
                name={speciesName(e.animal_name)}
                isShiny={Boolean(e.is_shiny)}
                onOpen={() => onOpenCapture({ id: e.capture_id, name: e.animal_name, image: e.image_url, rarity: e.rarity, isShiny: Boolean(e.is_shiny) })}
              >
                {e.voted_for && (
                  <img src={voteSeal} alt={t('social.contest.voted')} width={52} height={52} className="contest-vote-seal" />
                )}
              </ContestTile>

              <div className="mt-2 flex min-w-0 flex-1 flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/explorer/${e.user_id}/collection`)}
                  className="flex min-h-11 w-full min-w-0 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                >
                  <PremiumAvatar avatarUrl={e.avatar_url} name={author} size="sm" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere] text-xs leading-snug font-display font-semibold text-foreground hover:underline">{author}</span>
                </button>
                {e.is_mine ? (
                  <span className="mt-auto flex h-11 items-center justify-center text-xs font-semibold text-muted-foreground">{t('social.contest.yours')}</span>
                ) : !hasVoted ? (
                  <Button size="sm" disabled={busy} variant="secondary"
                    onClick={() => { hapticTap(); onRequestVote(e); }}
                    className="mt-auto h-11 w-full shrink-0 gap-2 rounded-xl px-3 text-sm font-bold text-primary active:scale-95">
                    <Vote className="h-4 w-4" />{t('social.contest.vote')}
                  </Button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
