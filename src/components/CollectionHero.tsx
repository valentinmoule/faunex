import { ChevronLeft, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import BoosterLettering, { boosterTheme } from '@/components/BoosterLettering';
import { bundledBoosterCover } from '@/lib/boosterCovers';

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
  actions?: ReactNode;
  xp?: number;
  /** Original theme cover selects the same lettering as its wrapper. */
  letteringImage?: string;
  /** Personal photos retain their neutral centre crop. */
  useThemeCrop?: boolean;
}

// Focus on each illustration's leading animal, not the centre of the tall wrapper.
const themeFocus: Record<string, number> = {
  jardin: 29, nuit: 22, mares: 26,
  foret: 18, canape: 27, bitume: 20,
  ciel: 42, sommets: 29, papillons: 38,
  rivages: 23, recifs: 25, savane: 32,
  jungle: 30, polaire: 20,
};

export function CollectionHero({
  image, overlay, title, subtitle, captured, total, icon, onBack,
  onRemove, removeLabel, actions, xp, letteringImage, useThemeCrop = true,
}: CollectionHeroProps) {
  const { t } = useTranslation();
  const pct = total > 0 ? Math.round((captured / total) * 100) : 0;
  const theme = letteringImage ? boosterTheme(letteringImage) : undefined;
  const illustrated = theme && theme !== 'advent';
  const focus = (theme && themeFocus[theme]) ?? 50;
  const bundled = illustrated && useThemeCrop ? bundledBoosterCover(theme) : undefined;
  const resolvedRemoveLabel = removeLabel ?? t('bestiary.collectionHero.remove');

  return (
    <header className={`relative w-full overflow-hidden ${illustrated ? `h-80 max-w-lg mx-auto collection-booster-illustrated collection-booster-theme-${theme} ${theme === 'jardin' ? 'collection-booster-garden-proposal' : ''}` : 'h-64 sm:h-72'}`}>
      {bundled ? (
        // Même cadrage que la couverture d'origine : la bande de ciel ajoutée en haut est sautée.
        <img
          src={bundled.src}
          alt={t('bestiary.collectionHero.altIllustration', { title })}
          className="absolute left-0 w-full h-auto max-w-none"
          style={{ top: `${focus}%`, transform: `translateY(-${(bundled.skyBand * 100 + focus).toFixed(2)}%)` }}
        />
      ) : (
        <img
          src={image}
          alt={t('bestiary.collectionHero.altIllustration', { title })}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ objectPosition: illustrated && useThemeCrop ? `50% ${focus}%` : 'center' }}
        />
      )}
      <div className="absolute inset-0" style={{ background: illustrated ? undefined : overlay }} />
      <div className={`absolute inset-0 ${illustrated ? 'bg-gradient-to-t from-black/75 via-black/10 to-black/10' : 'bg-gradient-to-t from-black/50 via-black/15 to-transparent'}`} />

      <div className="relative z-10 h-full max-w-lg mx-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-4 flex flex-col">
        <div className="flex items-center justify-between">
          <button onClick={onBack} aria-label={t('bestiary.collectionHero.back')} className="p-2 rounded-full bg-background/70 backdrop-blur-md border border-border/50 hover:bg-background transition-colors">
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>
          {actions ? actions : onRemove ? (
            <button onClick={onRemove} aria-label={resolvedRemoveLabel} className="p-2 rounded-full bg-background/70 backdrop-blur-md border border-border/50 text-destructive hover:bg-background transition-colors">
              <Trash2 className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        <div className="mt-auto">
          <div className="flex items-center gap-2 mb-1">
            {icon}
            {illustrated ? (
              <>
                <h1 className="sr-only">{title}</h1>
                <div aria-hidden="true" className="w-[240px] max-w-[85%] drop-shadow-sm">
                  <BoosterLettering title={title} image={letteringImage} />
                </div>
              </>
            ) : <h1 className="font-display font-bold text-3xl text-white leading-tight drop-shadow-sm">{title}</h1>}
          </div>
          {subtitle && <p className="text-xs text-white/75 font-display mb-2">{subtitle}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-display font-semibold text-white/90 tabular-nums">{captured}/{total} · {pct}%</span>
            {xp ? (
              <span className="inline-flex rounded-full bg-amber px-2 py-0.5 text-[11px] font-display font-extrabold text-foreground">
                {t('bestiary.collections.completeReward', { xp })}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

export default CollectionHero;
