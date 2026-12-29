import { cn } from '@/lib/utils';
import { useEffect, useRef, type ElementType, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useHideOnScroll } from '@/hooks/useHideOnScroll';

interface PageHeaderProps {
  children: ReactNode;
  className?: string;
  sticky?: boolean;
  /** Replie l'en-tête au défilement vers le bas, le réaffiche à la remontée. */
  autoHide?: boolean;
  /** Signalée à chaque changement d'état : les barres collées sous l'en-tête suivent le mouvement. */
  onHiddenChange?: (hidden: boolean) => void;
}

export function PageHeader({ children, className, sticky = false, autoHide = false, onHiddenChange }: PageHeaderProps) {
  const hidden = useHideOnScroll(sticky && autoHide);
  const notify = useRef(onHiddenChange);
  notify.current = onHiddenChange;
  useEffect(() => {
    notify.current?.(hidden);
  }, [hidden]);
  return (
    <header
      className={cn(
        'pt-[max(env(safe-area-inset-top),1rem)]',
        sticky && 'page-header-sticky sticky top-0 z-40',
        autoHide && 'transition-transform duration-300 ease-out will-change-transform',
        hidden && '-translate-y-full',
        className
      )}
    >
      {children}
    </header>
  );
}

interface SubPageHeaderProps {
  title: ReactNode;
  onBack: () => void;
  backLabel: string;
  /** Sous-titre discret sous le titre (compteur, état). */
  subtitle?: ReactNode;
  /** Actions alignées à droite. */
  actions?: ReactNode;
  /** Contenu supplémentaire sous la ligne de titre (recherche, onglets). */
  children?: ReactNode;
  /** Largeur maximale du contenu, alignée sur celle de la page. */
  widthClassName?: string;
  className?: string;
  sticky?: boolean;
}

/** En-tête commun des écrans secondaires : retour, titre, actions.
 *  Même hauteur, même typographie et même fond partout. */
export function SubPageHeader({ title, onBack, backLabel, subtitle, actions, children, widthClassName = 'max-w-lg', className, sticky = true }: SubPageHeaderProps) {
  return (
    <PageHeader sticky={sticky} className={cn('ds-bar px-4 pb-3', className)}>
      <div className={cn('mx-auto', widthClassName)}>
        <div className="flex min-h-11 items-center gap-1.5">
          <button type="button" onClick={onBack} aria-label={backLabel} className="ds-icon-btn -ml-2">
            <ArrowLeft aria-hidden />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="ds-title truncate">{title}</h1>
            {subtitle && <p className="ds-meta mt-0.5 truncate">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        {children}
      </div>
    </PageHeader>
  );
}

interface SectionHeadingProps {
  title: ReactNode;
  /** Information discrète à droite (compteur, comparaison). */
  meta?: ReactNode;
  as?: ElementType;
  id?: string;
  className?: string;
}

/** Titre de section commun : même typographie que « Mes captures ». */
export function SectionHeading({ title, meta, as: Tag = 'h2', id, className }: SectionHeadingProps) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <Tag id={id} className="ds-section min-w-0">{title}</Tag>
      {meta && <span className="ds-meta shrink-0">{meta}</span>}
    </div>
  );
}
