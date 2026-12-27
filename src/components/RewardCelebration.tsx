import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Check, Zap } from 'lucide-react';
import MascotScene from '@/components/MascotScene';
import { foxJump } from '@/assets/mascot';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

interface RewardCelebrationProps {
  /** Nom de la collection terminée. */
  title: string;
  /** XP déjà crédités par le serveur. */
  xp: number;
  /** Cases remplies (espèces, ou jours pour le calendrier de l'Avent). */
  total: number;
  /** Illustration du booster. */
  image?: string;
  kind?: 'collection' | 'advent';
  onClose: () => void;
}

const INTRO_MS = 1750;
const CONFETTI = ['--amber', '--amber-light', '--learning-green', '--forest-light', '--learning-rust'];

/**
 * Célébration d'une collection terminée, en deux temps façon Duolingo :
 * 1. le renard bondit sur une bande lumineuse avec « Collection complète ! » et des confettis ;
 * 2. il remonte, puis le bilan arrive : nom du booster, cartes d'XP (compteur qui défile) et de cases, bouton en relief.
 */
const RewardCelebration = ({ title, xp, total, image, kind = 'collection', onClose }: RewardCelebrationProps) => {
  const { t } = useTranslation();
  const still = usePrefersReducedMotion();
  const [stage, setStage] = useState<'intro' | 'summary'>(still ? 'summary' : 'intro');
  const [shown, setShown] = useState(still ? xp : 0);
  const button = useRef<HTMLButtonElement>(null);
  // Cible choisie une seule fois : cet écran est lui-même un dialogue et ne doit pas se viser au rendu suivant.
  const [target] = useState(() => (document.querySelector('[role="dialog"]') as HTMLElement | null) ?? document.body);

  // Tirage figé pour que les confettis ne bougent pas à chaque rendu.
  const pieces = useMemo(() => Array.from({ length: 30 }, (_, i) => ({
    id: i, x: 8 + Math.random() * 84, y: 18 + Math.random() * 50, delay: 0.18 + Math.random() * 0.35,
    size: 7 + Math.random() * 7, spin: (Math.random() - 0.5) * 720, color: CONFETTI[i % CONFETTI.length], round: i % 4 === 0,
  })), []);

  // Ouverture : vibration et fanfare, puis passage au bilan.
  useEffect(() => {
    hapticSuccess();
    playSfx('badge');
    if (still) return;
    const id = window.setTimeout(() => setStage('summary'), INTRO_MS);
    return () => window.clearTimeout(id);
  }, [still]);

  // Bilan : le compteur d'XP défile, puis se pose avec un petit son.
  useEffect(() => {
    if (stage !== 'summary') return;
    button.current?.focus({ preventScroll: true });
    if (still) { setShown(xp); return; }
    let raf = 0;
    const start = performance.now() + 420;
    const dur = 900;
    let landed = false;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / dur));
      setShown(Math.round(xp * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else if (!landed) { landed = true; playSfx('claim'); hapticTap(); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage, still, xp]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const advent = kind === 'advent';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collect-title"
      className="collect-screen"
      data-stage={stage}
      onClick={() => stage === 'intro' && setStage('summary')}
    >
      <div aria-hidden className="collect-band" />
      {!still && (
        <div aria-hidden className="collect-confetti">
          {pieces.map((p) => (
            <i key={p.id} style={{
              left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.round ? p.size : p.size * 0.7,
              background: `hsl(var(${p.color}))`, borderRadius: p.round ? '50%' : '3px',
              '--d': `${p.delay}s`, '--spin': `${p.spin}deg`,
            } as CSSProperties} />
          ))}
        </div>
      )}

      <div className="collect-hero">
        <div aria-hidden className="collect-glow" />
        <div aria-hidden className="collect-rays" />
        {image && <img src={image} alt="" aria-hidden className="collect-pack" draggable={false} />}
        <MascotScene src={foxJump} className="fox-fur collect-fox" />
      </div>
      <p aria-hidden className="collect-shout font-display">
        {t('bestiary.collections.celebrationTag')}
      </p>

      <div className="collect-summary">
        <p className="collect-rise collect-kicker font-display" style={{ '--d': '.05s' } as CSSProperties}>
          {t('bestiary.collections.celebrationTag')}
        </p>
        <h2 id="collect-title" className="collect-rise mt-1 font-display text-[1.75rem] font-black leading-tight text-foreground" style={{ '--d': '.12s' } as CSSProperties}>
          {title}
        </h2>
        <p className="collect-rise mx-auto mt-2 max-w-[290px] text-[0.95rem] leading-snug text-muted-foreground" style={{ '--d': '.2s' } as CSSProperties}>
          {t(advent ? 'bestiary.collections.celebrationLineAdvent' : 'bestiary.collections.celebrationLine', { count: total })}
        </p>

        <div className="mt-6 grid w-full grid-cols-2 gap-3">
          <div className="collect-tile" data-tone="xp" style={{ '--d': '.38s' } as CSSProperties}>
            <p>{t('bestiary.collections.celebrationXp')}</p>
            <p className="font-display" aria-label={`+${xp} XP`}>
              <Zap className="h-5 w-5 fill-current" aria-hidden />
              <span className="tabular-nums">+{shown}</span>
            </p>
          </div>
          <div className="collect-tile" data-tone="done" style={{ '--d': '.62s' } as CSSProperties}>
            <p>{t(advent ? 'bestiary.collections.celebrationDays' : 'bestiary.collections.celebrationSpecies')}</p>
            <p className="font-display">
              <Check className="h-5 w-5" strokeWidth={3.2} aria-hidden />
              <span className="tabular-nums">{total}/{total}</span>
            </p>
          </div>
        </div>

        <button
          ref={button}
          type="button"
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="collect-rise game-button mt-8 h-14 w-full font-display text-base uppercase tracking-wide"
          style={{ '--d': '.9s' } as CSSProperties}
        >
          {t('bestiary.collections.celebrationCta')}
        </button>
      </div>
    </div>,
    target,
  );
};

export default RewardCelebration;
