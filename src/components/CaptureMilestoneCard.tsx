import { useTranslation } from 'react-i18next';

export const MILESTONE_RANKS = [1, 10, 25, 50, 100] as const;
export type MilestoneRank = (typeof MILESTONE_RANKS)[number];

export const isMilestoneRank = (rank: number | undefined): rank is MilestoneRank =>
  typeof rank === 'number' && (MILESTONE_RANKS as readonly number[]).includes(rank);

const CONFIG: Record<MilestoneRank, { text: string }> = {
  1: { text: 'text-primary' },
  10: { text: 'text-primary' },
  25: { text: 'text-primary' },
  50: { text: 'text-amber-dark' },
  100: { text: 'text-amber-dark' },
};

/** Jalon discret intégré à la ligne de l'auteur d'une capture marquante (1re, 10e, 25e…). */
const CaptureMilestoneCard = ({ rank }: { rank: MilestoneRank }) => {
  const { t } = useTranslation();
  const { text } = CONFIG[rank];

  return (
    <span
      data-testid="capture-milestone"
      className={`capture-milestone inline-flex items-center font-display font-bold ${text}`}
    >
      {t(`social.explorers.milestone.label_${rank}`)}
    </span>
  );
};

export default CaptureMilestoneCard;
