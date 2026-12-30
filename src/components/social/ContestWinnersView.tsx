import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PremiumAvatar } from '@/components/PremiumAvatar';
import ContestTile from '@/components/social/ContestTile';
import type { ContestWinner } from '@/hooks/usePhotoContest';
import { thumbUrl } from '@/lib/imageUrl';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';

interface ContestWinnersViewProps {
  winners: ContestWinner[];
  onOpenCapture: (preview: { id: string; name: string; image: string; rarity: string; isShiny?: boolean }) => void;
}

export default function ContestWinnersView({ winners, onOpenCapture }: ContestWinnersViewProps) {
  const { t, i18n } = useTranslation();
  const { speciesName } = useSpeciesName();
  const navigate = useNavigate();

  if (winners.length === 0) {
    return <p className="px-4 py-12 text-center text-sm text-muted-foreground">{t('social.contest.winnersEmpty')}</p>;
  }

  const fmtDate = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });

  const [latest, ...previous] = winners;
  const latestAuthor = latest.display_name || latest.username || t('social.common.anonymous');

  return (
    <section className="px-4 space-y-6">
      <div className="relative isolate space-y-3 overflow-hidden rounded-3xl bg-secondary/40 p-4">
        <img src={thumbUrl(latest.image_url, 300)} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 h-full w-full scale-[2.25] object-cover opacity-15 blur-[50px]" />
        <div className="flex items-center justify-between gap-2"><h3 className="ds-section">{t('social.contest.latestWinnerLabel')}</h3><span className="rounded-full bg-card/80 px-2.5 py-1 text-[11px] font-bold text-foreground">{t('social.contest.votesCount', { count: latest.votes })}</span></div>
        <ContestTile
          image={latest.image_url}
          rarity={latest.rarity}
          name={speciesName(latest.animal_name)}
          isShiny={Boolean(latest.is_shiny)}
          frameless
          size={900}
          onOpen={() => onOpenCapture({ id: latest.capture_id, name: latest.animal_name, image: latest.image_url, rarity: latest.rarity, isShiny: Boolean(latest.is_shiny) })}
        />
        <button
          type="button"
          onClick={() => navigate(`/explorer/${latest.user_id}/collection`)}
          className="flex w-full min-w-0 items-center gap-2.5 pt-0.5 text-left"
        >
          <PremiumAvatar avatarUrl={latest.avatar_url} name={latestAuthor} size="md" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-display font-semibold text-foreground hover:underline">{latestAuthor}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {t('social.contest.weekOf', { date: fmtDate(latest.week_start) })}
            </span>
          </span>
        </button>
      </div>

      {previous.length > 0 && (
        <div className="space-y-3">
          <h3 className="ds-section">{t('social.contest.previousWinnersTitle')}</h3>
          <div className="grid grid-cols-2 gap-x-2 gap-y-5">
            {previous.map((w) => {
              const author = w.display_name || w.username || t('social.common.anonymous');
              return (
                <article key={`${w.week_start}-${w.capture_id}`} className="min-w-0 space-y-2">
                  <ContestTile
                    image={w.image_url}
                    rarity={w.rarity}
                    name={speciesName(w.animal_name)}
                    isShiny={Boolean(w.is_shiny)}
                    frameless
                    onOpen={() => onOpenCapture({ id: w.capture_id, name: w.animal_name, image: w.image_url, rarity: w.rarity, isShiny: Boolean(w.is_shiny) })}
                  />
                  <button
                    type="button"
                    onClick={() => navigate(`/explorer/${w.user_id}/collection`)}
                    className="flex w-full min-w-0 items-center gap-2 text-left"
                  >
                    <PremiumAvatar avatarUrl={w.avatar_url} name={author} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-display font-semibold text-foreground hover:underline">{author}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {fmtDate(w.week_start)} · {t('social.contest.votesCount', { count: w.votes })}
                      </span>
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}