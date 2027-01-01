import { Check, Gift, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useBoosterTint } from '@/lib/dominantColor';
import BoosterLettering, { boosterTheme } from '@/components/BoosterLettering';
import gardenTitleCover from '@/assets/boosters-illustrated/jardin-title.webp';
import gardenTitleMask from '@/assets/boosters-illustrated/jardin-title-mask.png';

/**
 * Collection présentée comme un vrai booster de cartes à collectionner :
 * illustration pleine largeur, scellages métalliques striés et crantés,
 * titre et compteur posés à plat, et ombre portée douce.
 * Le lettrage reste traduit et imprimé à plat sur l'illustration.
 */
export interface CollectionTileProps {
  title: string;
  image: string;
  overlay: string;
  captured: number;
  total: number;
  complete: boolean;
  claimed: boolean;
  claiming?: boolean;
  onOpen: () => void;
  onClaim: () => void;
  /** Niveau requis si le booster est encore scellé. */
  lockedLevel?: number;
  /** XP remporté à la complétion du booster. */
  xp?: number;
  /** Booster éphémère d'événement : packaging spécial rouge et or. */
  event?: boolean;
  /** Small static wrapper illustration, without controls or progress. */
  preview?: boolean;
}

const titleCovers = import.meta.glob<string>('/src/assets/boosters-illustrated/*-title.webp', { eager: true, import: 'default', query: '?url' });

const titleMasks = import.meta.glob<string>('/src/assets/boosters-illustrated/*-title-mask.png', { eager: true, import: 'default', query: '?url' });

const CollectionTile = ({
  title,
  image,
  captured,
  total,
  complete,
  claimed,
  claiming,
  onOpen,
  onClaim,
  lockedLevel,
  xp,
  event,
  preview = false,
}: CollectionTileProps) => {
  const { t } = useTranslation();
  const readyToClaim = complete && !claimed;
  const gold = readyToClaim || claimed;
  const tint = useBoosterTint(image);
  const theme = boosterTheme(image);
  const illustrated = theme !== 'advent';
  const themedCover = titleCovers[`/src/assets/boosters-illustrated/${theme}-title.webp`];
  const themedMask = titleMasks[`/src/assets/boosters-illustrated/${theme}-title-mask.png`];
  const gardenProposal = /boosters-illustrated(?:%2F|\/)jardin-2027\./i.test(image);
  const progress = total > 0 ? Math.min(100, Math.max(0, captured / total * 100)) : 0;
  const Face = preview ? 'div' : Button;
  // Scellages métalliques teintés par la couleur dominante de l'illustration
  // (le doré de complétion reste prioritaire).
  const tintStyle = !gold && !event && tint
    ? ({
        '--booster-crimp': `hsl(${tint.base})`,
        '--booster-foil-v': `linear-gradient(180deg, hsl(${tint.light}), hsl(${tint.base}) 50%, hsl(${tint.dark}))`,
        '--booster-foil-v-bottom': `linear-gradient(0deg, hsl(${tint.light}), hsl(${tint.base}) 50%, hsl(${tint.dark}))`,
      } as React.CSSProperties)
    : undefined;

  return (
    <div className={`collection-booster relative w-full rounded-[7px] ${illustrated ? `collection-booster-illustrated collection-booster-theme-${theme}` : ''} ${gardenProposal ? 'collection-booster-garden-proposal' : ''} ${lockedLevel ? 'collection-booster-locked' : ''} ${gold ? 'collection-booster-gold' : ''} ${readyToClaim && !lockedLevel ? 'collection-booster-ready' : ''} ${event ? 'collection-booster-event' : ''}`} style={tintStyle}>
      <Face
        {...(!preview ? { variant: 'ghost' as const, onClick: onOpen } : { role: 'img' })}
        onPointerMove={illustrated && !preview ? (e) => {
          if (e.pointerType !== 'mouse' || e.currentTarget.closest('[data-scrolling="true"]') || lockedLevel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.min(100, Math.max(0, (e.clientX - rect.left) / rect.width * 100));
          const y = Math.min(100, Math.max(0, (e.clientY - rect.top) / rect.height * 100));
          e.currentTarget.style.setProperty('--booster-foil-x', `${x}%`);
          e.currentTarget.style.setProperty('--booster-foil-y', `${y}%`);
        } : undefined}
        onPointerLeave={illustrated && !preview ? (e) => {
          e.currentTarget.style.removeProperty('--booster-foil-x');
          e.currentTarget.style.removeProperty('--booster-foil-y');
        } : undefined}
        aria-label={preview ? title : `${title} ${captured}/${total}${gold ? ` — ${t('bestiary.collections.completed')}` : ''}`}
        className="collection-booster-face relative block h-auto w-full aspect-[0.56] overflow-hidden p-0 text-left whitespace-normal hover:bg-transparent [&_svg]:size-3"
      >
        {/* Illustration pleine largeur */}
        <img
          src={gardenProposal ? gardenTitleCover : themedCover ?? image}
          alt=""
          aria-hidden="true"
          loading="lazy"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="collection-booster-print absolute inset-0" />

        {/* Scellage haut : aluminium serti + bord cranté */}
        <div className="collection-booster-seal absolute inset-x-0 top-0 h-[7%]" />
        <div className="collection-booster-crimp absolute inset-x-0 top-[7%]" />
        {/* Encoche de suspension découpée dans l'aluminium */}
        <span aria-hidden="true" className="collection-booster-hang absolute left-1/2 top-[1.6%] h-[3.2%] w-[16%] -translate-x-1/2 rounded-full" />
        {event && <span aria-hidden="true" className="collection-booster-snow pointer-events-none absolute inset-0" />}



        {lockedLevel && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-center">
            <span className="booster-lock-seal flex h-12 w-12 items-center justify-center rounded-full"><Lock className="!h-5 !w-5" strokeWidth={2.4} /></span>
            <span className="rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-display font-extrabold uppercase tracking-wide text-foreground">{t('bestiary.collections.unlockAtLevel', { level: lockedLevel })}</span>
          </div>
        )}

        {/* Fondu plein cadre : le titre est imprimé sur l’illustration. */}
        <div aria-hidden="true" className="collection-booster-title-fade pointer-events-none absolute inset-x-0 bottom-[4.5%] h-[40%]" />
        {/* Le titre passe derrière l'écureuil : masque découpé sur le ciel de l'illustration. */}
        {gardenProposal && (
          <div className="garden-title-layer pointer-events-none absolute inset-0 z-10" style={{ WebkitMaskImage: `url(${gardenTitleMask})`, maskImage: `url(${gardenTitleMask})` }}>
            <div className="garden-title-top absolute"><BoosterLettering title={title} image={image} /></div>
          </div>
        )}
        {illustrated && !gardenProposal && (
          <div className="garden-title-layer pointer-events-none absolute inset-0 z-10" style={themedMask ? { WebkitMaskImage: `url(${themedMask})`, maskImage: `url(${themedMask})` } : undefined}><div className="themed-title-top absolute"><BoosterLettering title={title} image={image} /></div></div>
        )}
        <div className="collection-booster-lettering-area absolute inset-x-[8%] bottom-[8%] z-10 text-center">
          {!illustrated && <BoosterLettering title={title} image={image} />}
          {!preview && <div className="collection-booster-stats mt-2 flex items-center justify-between gap-2">
            <span className="collection-booster-count font-display text-[11px] font-bold tabular-nums">
              {captured}<span className="opacity-70"> / {total}</span>
            </span>
            {gold && !lockedLevel ? (
              <span className="collection-booster-completion-label inline-flex items-center gap-1 font-display text-[11px] font-bold">
                <Check aria-hidden="true" className="!h-3 !w-3" strokeWidth={2.5} />
                {t('bestiary.collections.completed')}
              </span>
            ) : xp ? <span className="collection-booster-xp inline-flex items-center font-display text-[10px] font-extrabold">+{xp} XP</span> : null}
          </div>}
          {!preview && !lockedLevel && total > 0 && (
            <div
              role="progressbar"
              aria-label={t('bestiary.collections.progressLabel', { title })}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={Math.min(total, Math.max(0, captured))}
              className="collection-booster-progress mx-1 mt-1.5 h-1 overflow-hidden rounded-full"
            >
              <div className="collection-booster-progress-fill h-full rounded-full" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>

        {/* Scellage bas : aluminium serti + bord cranté */}
        <div className="collection-booster-crimp collection-booster-crimp-bottom absolute inset-x-0 bottom-[4.5%]" />
        <div className="collection-booster-seal collection-booster-seal-bottom absolute inset-x-0 bottom-0 h-[4.5%]" />

        {/* Volume coussin : bords latéraux assombris, centre bombé */}
        <div className="collection-booster-volume pointer-events-none absolute inset-0" />

        {/* Reflets plastique */}
        <div className="collection-booster-gloss pointer-events-none absolute inset-0" />
        {illustrated && !lockedLevel && (
          <>
            <div aria-hidden="true" className="garden-wrapper-metal pointer-events-none absolute inset-0" />
            <div aria-hidden="true" className="garden-wrapper-holo pointer-events-none absolute inset-0" />
          </>
        )}
      </Face>

      {!preview && readyToClaim && !lockedLevel && (
        <div className="absolute bottom-0 left-1/2 z-10 -translate-x-1/2 translate-y-1/2">
          <Button
            variant="collection"
            onClick={onClaim}
            disabled={claiming}
            aria-label={t('bestiary.collections.claim')}
            className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-amber px-3.5 py-1.5 text-xs font-display font-bold text-background shadow-md transition active:scale-95 disabled:opacity-60"
          >
            <Gift className="h-3.5 w-3.5" />
            {t('bestiary.collections.claim')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default CollectionTile;
