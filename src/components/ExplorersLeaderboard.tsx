import CategoryChipIcon from '@/components/CategoryChipIcon';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Infinity as InfinityIcon } from 'lucide-react';
import CategoryLeaderboard from '@/components/CategoryLeaderboard';
import { Chip as RoundChip } from '@/components/CategoryChipRow';
import LeagueTrophy from '@/components/league/LeagueTrophy';
import { hapticTap } from '@/lib/haptics';
import { LEADERBOARD_CATEGORIES, type LeaderboardBoard } from '@/lib/leaderboardBoard';

/**
 * Classements des Défis : une seule rangée de pastilles, la ligue de la
 * semaine en premier, puis le classement mondial et chaque catégorie.
 */
export default function ExplorersLeaderboard({
  board,
  onBoardChange,
  renderLeague = (node) => node,
}: {
  board: LeaderboardBoard;
  onBoardChange: (next: LeaderboardBoard) => void;
  /** Permet d'envelopper la ligue (bilan de fin de semaine). */
  renderLeague?: (node: ReactNode) => ReactNode;
}) {
  const { t } = useTranslation();
  const select = (next: LeaderboardBoard) => {
    if (next === board) return;
    hapticTap();
    onBoardChange(next);
  };
  const isLeague = board === 'league';

  const list = (
    <CategoryLeaderboard
      key={board}
      category={isLeague || board === 'all' ? 'all' : board}
      inline
      period={isLeague ? 'week' : 'all'}
      scope="global"
      showResetBadge={false}
      metric={isLeague ? 'league' : board === 'all' ? 'xp' : 'captures'}
    />
  );

  return (
    <section className="px-4">
      <div role="radiogroup" aria-label={t('social.leaderboard.ranking')} className="no-scrollbar -mx-3 mb-1 mt-2 flex gap-1 overflow-x-auto px-3 pt-1 pb-0.5">
        <RoundChip selected={isLeague} label={t('social.leaderboard.tabLeague')} onClick={() => select('league')}>
          <span className="flex h-full w-full items-center justify-center bg-chip-favorites"><LeagueTrophy tier={3} size={46} className="drop-shadow-none" /></span>
        </RoundChip>
        <RoundChip selected={board === 'all'} label={t('social.leaderboard.tabAllTime')} onClick={() => select('all')}>
          <span className="flex h-full w-full items-center justify-center bg-chip-all"><InfinityIcon className="h-7 w-7 text-foreground" strokeWidth={2.25} /></span>
        </RoundChip>
        {LEADERBOARD_CATEGORIES.map((category) => (
          <RoundChip key={category} selected={board === category} label={t(`bestiary.categoryNames.${category}`, { defaultValue: category })} onClick={() => select(category)}>
            <CategoryChipIcon category={category} />
          </RoundChip>
        ))}
      </div>
      {!isLeague && (
        <div className="flex h-[34px] items-center px-1 pt-1">
          <h2 className="min-w-0 truncate text-[15px] font-display font-bold text-foreground">
            {board === 'all' ? t('social.leaderboard.titleAllTime') : t(`bestiary.categoryNames.${board}`, { defaultValue: board })}
          </h2>
        </div>
      )}
      {isLeague ? renderLeague(list) : list}
    </section>
  );
}
