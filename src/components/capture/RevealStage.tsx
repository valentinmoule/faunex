import { memo, useMemo, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { X, Crop } from 'lucide-react';
import { type Rarity, RARITY_RANK } from '@/data/mockData';
import { rarityTileBorder } from '@/lib/bestiary';
import { RarityBadge } from '@/components/RarityBadge';
import SpeciesNumberBadge from '@/components/SpeciesNumberBadge';
import type { AnimalResult } from '@/types/capture';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import type { RevealPhase } from '@/hooks/useCaptureReveal';
import { revealTimings } from '@/hooks/useCaptureReveal';
import { foxScratch } from '@/assets/mascot';
import MascotScene from '@/components/MascotScene';

type Finish = 'plain' | 'gold' | 'iridescent';

/** Mythic/legendary borders carry extra classes (`tile-border-iridescent tile-finish-mythic`):
 *  read only the border token, otherwise the palette lookup is undefined and the reveal crashes. */
export const revealFinish = (rarity: string): Finish => {
  const token = (rarityTileBorder[rarity] || '').split(/\s+/).find((c) => c.startsWith('tile-border-'));
  const finish = token?.replace('tile-border-', '');
  return finish === 'gold' || finish === 'iridescent' ? finish : 'plain';
};

const PALETTES: Record<Finish, string[]> = {
  plain: ['hsl(145 63% 49%)', 'hsl(145 70% 62%)', 'hsl(215 15% 92%)', 'hsl(48 96% 64%)', 'hsl(200 85% 62%)'],
  gold: ['hsl(45 100% 62%)', 'hsl(40 95% 52%)', 'hsl(52 100% 86%)', 'hsl(34 90% 46%)', 'hsl(0 0% 100%)'],
  iridescent: ['hsl(326 80% 72%)', 'hsl(190 90% 66%)', 'hsl(280 70% 72%)', 'hsl(48 100% 72%)', 'hsl(0 0% 100%)', 'hsl(215 30% 88%)'],
};

/** Générateur déterministe : mêmes particules à chaque rendu, aucun saut visuel. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

interface Props {
  phase: RevealPhase;
  rarity: Rarity;
  animal: AnimalResult | null;
  photo: string | null;
  onSkip: () => void;
  /** Clic sur la photo révélée : ouvre le recadrage. */
  onPhotoClick?: () => void;
  /** Quitter la révélation sans ranger ni corriger la capture. */
  onClose?: () => void;
  /** Ligne d'infos sous le nom (confiance, nombre d'explorateurs). */
  stats?: ReactNode;
  /** Actions affichées sous la carte une fois révélée ; l'espace est réservé dès la montée
   *  pour que la carte ne saute pas au moment du retournement. */
  actions?: ReactNode;
  /** Numéro d'espèce de la fiche du Bestiaire, posé en haut à gauche de la carte révélée. */
  speciesNumber?: number | null;
  /** Grande famille de l'espèce, affichée à côté du numéro. */
  category?: string | null;
  /** Anecdote déjà localisée par CapturePage, sans nouvel appel d'identification. */
  funFact?: string | null;
  /** Tirage shiny du serveur, révélé juste après le retournement : carte sans cadre et reflet réservé. */
  shiny?: boolean;
}

/**
 * Révélation plein écran façon lootbox : la carte tremble de plus en plus,
 * puis se retourne dans un flash avec onde de choc, confettis et rayons.
 * Intensité proportionnelle au rang de rareté (0 → 7). Uniquement transform/opacity.
 */
const RevealStage = ({ phase, rarity, animal, photo, onSkip, onPhotoClick, onClose, stats, actions, speciesNumber, category, funFact, shiny = false }: Props) => {
  const { t } = useTranslation();
  const { speciesName } = useSpeciesName();
  const rank = RARITY_RANK[rarity] ?? 0;
  const finish = revealFinish(rarity);
  const timings = revealTimings(rarity);
  const discoveryFact = (funFact ?? animal?.fun_fact)?.trim();

  const confetti = useMemo(() => {
    const rnd = seeded(97 + rank * 13);
    const palette = PALETTES[finish];
    const count = 12 + rank * 8;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + rnd() * 0.5;
      const dist = 110 + rnd() * (120 + rank * 22);
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 40,
        fall: 140 + rnd() * 220,
        rot: (rnd() - 0.5) * 900,
        delay: rnd() * 120,
        dur: 1100 + rnd() * 700,
        w: 5 + rnd() * 5,
        h: rnd() > 0.5 ? 10 + rnd() * 6 : 6 + rnd() * 4,
        round: rnd() > 0.7,
        color: palette[i % palette.length],
      };
    });
  }, [rank, finish]);

  const sparks = useMemo(() => {
    const rnd = seeded(31 + rank);
    const count = 6 + rank * 2;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * 360 + rnd() * 20;
      return { angle, dist: 140 + rnd() * 90, delay: rnd() * timings.charge * 0.7, size: 3 + rnd() * 3 };
    });
  }, [rank, timings.charge]);

  const twinkles = useMemo(() => {
    if (rank < 3) return [];
    const rnd = seeded(211 + rank);
    return Array.from({ length: rank * 2 }, () => ({
      x: 8 + rnd() * 84,
      y: 12 + rnd() * 60,
      delay: 300 + rnd() * 1400,
      s: 0.6 + rnd() * 0.9,
    }));
  }, [rank]);

  const shinyStars = useMemo(() => {
    const rnd = seeded(733);
    return Array.from({ length: 22 }, (_, i) => {
      const angle = (i / 22) * Math.PI * 2 + rnd() * 0.4;
      const dist = 120 + rnd() * 170;
      return { dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist, delay: rnd() * 180, s: 0.7 + rnd() * 1.1, hue: Math.round(rnd() * 360) };
    });
  }, []);

  if (phase !== 'charging' && phase !== 'burst') return null;
  const isShiny = shiny && phase === 'burst';

  const label = rank >= 6 ? t('capture.identify.legendary') : rank >= 3 ? t('capture.identify.exceptional') : rank >= 2 ? t('capture.identify.shining') : t('capture.identify.identifying');

  const vars = {
    '--rv-charge': `${timings.charge}ms`,
    '--rv-amp': `${2 + rank * 1.4}deg`,
    '--rv-flash': 0.45 + rank * 0.075,
    '--rv-frame': `var(--rarity-frame-${finish === 'plain' ? 'neutral' : finish})`,
  } as CSSProperties;

  return createPortal(
    <div
      className={`reveal-stage rv-${finish} ${phase === 'burst' && rank >= 5 ? 'rv-quake' : ''} ${isShiny ? 'rv-is-shiny' : ''}`}
      data-shiny={isShiny ? 'true' : undefined}
      style={vars}
      onClick={phase === 'charging' ? onSkip : undefined}
      role="presentation"
    >
      {/* Le fond appartient à la révélation, pas à la page Capture dont la
          hauteur change pendant la sauvegarde. Un seul calque au rangement. */}
      <div className="rv-scenery" aria-hidden="true">
        {photo && <img src={photo} alt="" className="rv-scene-photo" />}
        <div className={`rv-backdrop ${phase === 'burst' ? 'is-burst' : ''}`} style={{ opacity: 0.55 + rank * 0.05 }} />
      </div>

      {rank >= 2 && (
        <div className={`rv-rays ${phase === 'burst' ? 'is-burst' : ''}`} style={{ opacity: Math.min(0.25 + rank * 0.1, 0.9) }}>
          <div className="rv-rays-inner" />
          {rank >= 6 && <div className="rv-rays-inner rv-rays-reverse" />}
        </div>
      )}

      {/* Montée : étincelles aspirées vers la carte */}
      {phase === 'charging' && (
        <div className="rv-center">
          {sparks.map((s, i) => (
            <span
              key={i}
              className="rv-spark"
              style={{ '--a': `${s.angle}deg`, '--d': `${s.dist}px`, '--delay': `${s.delay}ms`, width: s.size, height: s.size } as CSSProperties}
            />
          ))}
          <div className="rv-charge-ring" />
        </div>
      )}

      {/* Explosion */}
      {phase === 'burst' && (
        <>
          <div className="rv-flash" />
          {rank >= 6 && <div className="rv-flash rv-flash-2" />}
          <div className="rv-center">
            {Array.from({ length: 1 + Math.floor(rank / 3) }).map((_, i) => (
              <span key={i} className="rv-shock" style={{ animationDelay: `${i * 140}ms` }} />
            ))}
            {confetti.map((c, i) => (
              <span
                key={i}
                className="rv-confetti"
                style={{
                  '--dx': `${c.dx}px`, '--dy': `${c.dy}px`, '--fall': `${c.fall}px`, '--rot': `${c.rot}deg`,
                  animationDelay: `${c.delay}ms`, animationDuration: `${c.dur}ms`,
                  width: c.w, height: c.h, background: c.color, borderRadius: c.round ? '50%' : '2px',
                } as CSSProperties}
              />
            ))}
          </div>
          {twinkles.map((tw, i) => (
            <span key={i} className="rv-twinkle" style={{ left: `${tw.x}%`, top: `${tw.y}%`, animationDelay: `${tw.delay}ms`, '--s': tw.s } as CSSProperties}>✦</span>
          ))}
        </>
      )}

      {/* Shiny : second éclat, irisé, juste après le retournement */}
      {isShiny && (
        <>
          <div className="rv-shiny-flash" aria-hidden />
          <div className="rv-center" aria-hidden>
            <span className="rv-shiny-ring" />
            <span className="rv-shiny-ring rv-shiny-ring-2" />
            {shinyStars.map((s, i) => (
              <span
                key={i}
                className="rv-shiny-star"
                style={{ '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, '--s': s.s, '--hue': s.hue, animationDelay: `${s.delay}ms` } as CSSProperties}
              >✦</span>
            ))}
          </div>
        </>
      )}

      {onClose && phase === 'burst' && (
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="rv-close inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary-foreground/10 text-primary-foreground/80 backdrop-blur-sm transition-colors hover:bg-primary-foreground/20 hover:text-primary-foreground active:scale-95"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      )}

      <div className="rv-content">
        <div className="rv-card-slot">
          {phase === 'charging' ? (
            <div className="rv-card rv-card-back">
              <div className="rv-card-back-inner">
                {photo && <img src={photo} alt="" className="rv-back-photo" />}
                <span className="rv-question">?</span>
              </div>
            </div>
          ) : (
            <div className="rv-card rv-card-front">
              <div className="rv-card-front-inner">
                {photo && <img src={photo} alt="" />}
                {rank >= 3 && !isShiny && <span className="rv-shine" />}
                {isShiny && (
                  <>
                    <span className="rv-shiny-foil" aria-hidden />
                    <span className="rv-shiny-glitter" aria-hidden />
                    <span className="rv-shiny-sweep" aria-hidden />
                  </>
                )}
              </div>
              {phase === 'burst' && onPhotoClick && (
                <button type="button" onClick={onPhotoClick} aria-label={t('capture.reveal.crop')} className="rv-card-crop">
                  <span className="rv-card-crop-hint" aria-hidden><Crop className="h-3.5 w-3.5" /></span>
                </button>
              )}
            </div>
          )}
          {phase === 'burst' && (
            <div className="absolute top-[14px] left-[14px] z-20 pointer-events-none">
              <SpeciesNumberBadge speciesNumber={speciesNumber} category={category} />
            </div>
          )}
        </div>

        {phase === 'charging' ? (
          <p className="rv-label">{label}</p>
        ) : (
          animal && (
            <div className="rv-texts">
              {isShiny && (
                <p className="rv-shiny-tag font-display" data-testid="reveal-shiny">
                  <span aria-hidden>✦</span>{t('capture.reveal.shiny')}<span aria-hidden>✦</span>
                </p>
              )}
              <div className="rv-stars">
                <RarityBadge rarity={rarity} showLabel className="capture-result-rarity" />
              </div>
              <h2 className="rv-name font-display">{speciesName(animal.animal_name)}</h2>
              <p className="rv-sci">{animal.scientific_name}</p>
              {stats && <div className="rv-stats">{stats}</div>}
            </div>
          )
        )}
        {phase === 'burst' && animal && discoveryFact && (
          <aside className="rv-discovery" aria-label={t('capture.detail.didYouKnow')}>
            <MascotScene src={foxScratch} className="rv-discovery-fox" />
            <div className="detail-funfact rv-discovery-bubble">
              <p className="relative text-[13px] font-medium leading-snug text-foreground">
                <strong className="font-bold text-primary">{t('capture.detail.didYouKnow')}</strong>{' '}
                {discoveryFact}
              </p>
            </div>
          </aside>
        )}
      </div>

      {actions && (
        <div className={`rv-actions ${phase === 'burst' ? 'is-visible' : ''}`} aria-hidden={phase !== 'burst'}>
          {actions}
        </div>
      )}
    </div>,
    document.body,
  );
};

export default memo(RevealStage);
