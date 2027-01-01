import { ChevronLeft, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface CollectionHeroProps {
  image: string;
  overlay: string;
  title: string;
  subtitle?: string;
  captured: number;
  total: number;
  icon?: ReactNode;
  onBack: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  /** Remplace le bouton corbeille par un bouton d'actions défilantes (⋯). */
  actions?: ReactNode;
  /** XP remporté en complétant la collection. */
  xp?: number;
  /** Whole wrapper beside the title, over a blurred backdrop. */
  booster?: ReactNode;
}

export function CollectionHero({
  image,
  overlay,
  title,
  subtitle,
  captured,
  total,
  icon,
  onBack,
  onRemove,
  removeLabel,
  actions,
  xp,
  booster,
}: CollectionHeroProps) {
  const { t } = useTranslation();
  const pct = total > 0 ? Math.round((captured / total) * 100) : 0;
  const resolvedRemoveLabel = removeLabel ?? t('bestiary.collectionHero.remove');

  return (
    <header className={`relative w-full overflow-hidden ${booster ? 'min-h-[280px] bg-foreground' : 'h-64 sm:h-72'}`}>
      <img
        src={image}
        alt={booster ? '' : t('bestiary.collectionHero.altIllustration', { title })}
        aria-hidden={booster ? true : undefined}
        className={`absolute inset-0 w-full h-full object-cover ${booster ? 'scale-[1.9] blur-[42px] saturate-[1.12]' : ''}`}
      />
<div className="absolute inset-0" style={{ background: overlay }} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />

      <div className={`relative z-10 max-w-lg mx-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-5 flex flex-col ${booster ? '' : 'h-full'}`}>
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            aria-label={t('bestiary.collectionHero.back')}
            className="p-2 rounded-full bg-background/70 backdrop-blur-md border border-border/50 hover:bg-background transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>
          {actions ? (
            actions
          ) : onRemove ? (
            <button
              onClick={onRemove}
              aria-label={resolvedRemoveLabel}
              className="p-2 rounded-full bg-background/70 backdrop-blur-md border border-border/50 text-destructive hover:bg-background transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        <div className={booster ? 'mt-5 flex items-center gap-5 sm:gap-7' : 'mt-auto'}>
          {booster && <div className="w-[100px] sm:w-[112px] shrink-0 pointer-events-none" aria-hidden="true">{booster}</div>}
          <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            {icon}
<h1 className={`font-display font-bold text-white leading-tight drop-shadow-sm ${booster ? 'text-2xl sm:text-3xl' : 'text-3xl'}`}>
              {title}
            </h1>
          </div>
          {subtitle && (
<p className="text-xs text-white/75 font-display mb-2">{subtitle}</p>
          )}
          {/* Compteur seul — sans barre de progression */}
          <div className={booster ? 'mt-3 flex flex-wrap items-center gap-x-2 gap-y-2' : ''}>
          <span className="text-xs font-display font-semibold text-white/90 tabular-nums">
            {captured}/{total} · {pct}%
          </span>
          {xp ? (
            <span className={`${booster ? '' : 'ml-2'} inline-flex rounded-full bg-amber px-2 py-0.5 text-[11px] font-display font-extrabold text-foreground`}>
              {t('bestiary.collections.completeReward', { xp })}
            </span>
          ) : null}
          </div>
          </div>
        </div>
      </div>
    </header>
  );
}

export default CollectionHero;
