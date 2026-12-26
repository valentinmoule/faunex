import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { PremiumAvatar } from '@/components/PremiumAvatar';
import { Button } from '@/components/ui/button';
import { CollectorEditionMark } from '@/components/social/CollectorEdition';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { thumbUrl } from '@/lib/imageUrl';
import type { ContestWinner } from '@/hooks/usePhotoContest';

const STORY_MS = 5000;
const TICK_MS = 50;
const HOLD_MS = 220;

/** Photos primées en plein écran, à faire défiler comme des stories. */
export default function ContestWinnerStories({ winners, onClose, onOpenCard, onOpenExplorer }: {
  winners: ContestWinner[];
  onClose: () => void;
  onOpenCard: (winner: ContestWinner) => void;
  onOpenExplorer: (userId: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { speciesName } = useSpeciesName();
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef(0);
  const reduceMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const last = winners.length - 1;

  const go = useCallback((delta: number) => {
    setElapsed(0);
    setIndex((i) => {
      const next = i + delta;
      if (next > last) { onClose(); return i; }
      return Math.max(0, next);
    });
  }, [last, onClose]);

  // Avance automatique, suspendue pendant un appui long et si les animations sont réduites.
  useEffect(() => {
    if (paused || reduceMotion) return;
    const id = window.setInterval(() => setElapsed((e) => e + TICK_MS), TICK_MS);
    return () => window.clearInterval(id);
  }, [paused, reduceMotion, index]);
  useEffect(() => { if (elapsed >= STORY_MS) go(1); }, [elapsed, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [go, onClose]);

  const w = winners[index];
  if (!w) return null;
  const author = w.display_name || w.username || t('social.common.anonymous');
  const week = new Date(`${w.week_start}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('social.contest.allWinnersTitle')} className="fixed inset-0 z-[1300] bg-foreground text-background animate-in fade-in duration-200">
      <div className="relative mx-auto flex h-full max-w-lg flex-col">
        <img src={thumbUrl(w.image_url, 200)} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-150 object-cover opacity-50 blur-3xl" />
        <div aria-hidden className="absolute inset-0 bg-foreground/55" />

        {/* Zones tactiles : gauche = précédente, droite = suivante, appui long = pause */}
        <div
          className="absolute inset-0 z-10 touch-none select-none"
          onPointerDown={() => { pressedAt.current = Date.now(); setPaused(true); }}
          onPointerCancel={() => setPaused(false)}
          onPointerUp={(e) => {
            setPaused(false);
            if (Date.now() - pressedAt.current > HOLD_MS) return;
            const rect = e.currentTarget.getBoundingClientRect();
            go(e.clientX - rect.left < rect.width / 3 ? -1 : 1);
          }}
        />

        <header className="relative z-20 px-3 pt-[calc(env(safe-area-inset-top)+0.625rem)] pointer-events-none">
          <div className="flex gap-1" aria-hidden>
            {winners.map((x, i) => (
              <span key={`${x.week_start}-${x.capture_id}`} className="h-[3px] flex-1 overflow-hidden rounded-full bg-background/30">
                <span className="block h-full rounded-full bg-background" style={{ width: i < index ? '100%' : i > index ? '0%' : reduceMotion ? '100%' : `${Math.min(100, (elapsed / STORY_MS) * 100)}%` }} />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <button type="button" onClick={() => onOpenExplorer(w.user_id)} className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <PremiumAvatar avatarUrl={w.avatar_url} name={author} size="md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-display font-bold">{author}</span>
                <span className="block truncate text-[11px] text-background/75">{t('social.contest.weekOf', { date: week })} · {t('social.contest.votesCount', { count: w.votes })}</span>
              </span>
            </button>
            <button type="button" onClick={onClose} aria-label={t('social.contest.storyClose')} className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background/15">
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 py-4">
          <img key={w.capture_id} src={thumbUrl(w.image_url, 900)} alt={speciesName(w.animal_name)} className="max-h-full max-w-full rounded-3xl object-contain shadow-2xl animate-in fade-in zoom-in-95 duration-300" />
        </div>

        <footer className="relative z-20 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pointer-events-none">
          <p className="flex items-baseline gap-1.5 text-2xl font-display font-extrabold leading-tight">
            <span className="min-w-0 truncate">{speciesName(w.animal_name)}</span>
            <CollectorEditionMark className="shrink-0 text-base" />
          </p>
          <p className="mt-0.5 text-xs text-background/75">{t('social.contest.storyCounter', { n: index + 1, total: winners.length })}</p>
          <Button variant="secondary" size="lg" onClick={() => onOpenCard(w)} className="pointer-events-auto mt-3 w-full">{t('social.contest.storyViewCard')}</Button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
