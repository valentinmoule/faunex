import { Sparkles, Medal, Award, Trophy, Crown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const MILESTONE_RANKS = [1, 10, 25, 50, 100] as const;
export type MilestoneRank = (typeof MILESTONE_RANKS)[number];

export const isMilestoneRank = (rank: number | undefined): rank is MilestoneRank =>
  typeof rank === 'number' && (MILESTONE_RANKS as readonly number[]).includes(rank);

const CONFIG: Record<MilestoneRank, { Icon: typeof Medal; text: string }> = {
  1: { Icon: Sparkles, text: 'text-primary' },
  10: { Icon: Medal, text: 'text-primary' },
  25: { Icon: Award, text: 'text-primary' },
  50: { Icon: Trophy, text: 'text-amber-dark' },
  100: { Icon: Crown, text: 'text-amber-dark' },
};

/** Jalon discret intégré à la ligne de l'auteur d'une capture marquante (1re, 10e, 25e…). */
const CaptureMilestoneCard = ({ rank }: { rank: MilestoneRank }) => {
  const { t } = useTranslation();
  const { Icon, text } = CONFIG[rank];

  return (
    <span
      data-testid="capture-milestone"
      className={`capture-milestone inline-flex items-center gap-1 font-display font-bold ${text}`}
    >
      <Icon className="capture-milestone-icon h-3 w-3 shrink-0" aria-hidden />
      {t(`social.explorers.milestone.label_${rank}`)}
    </span>
  );
};

export default CaptureMilestoneCard;
