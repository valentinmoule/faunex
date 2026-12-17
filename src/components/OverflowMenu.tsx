import { useState, type ReactNode } from 'react';
import { Drawer } from 'vaul';
import { MoreHorizontal } from 'lucide-react';

export interface OverflowMenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  tone?: 'default' | 'destructive';
}

interface OverflowMenuProps {
  /** Libellé du bouton (accessibilité) : « Plus d'actions ». */
  label: string;
  items: OverflowMenuItem[];
  /** Conservé pour compatibilité d'API ; ignoré avec le panneau bas. */
  align?: 'start' | 'center' | 'end';
  triggerClassName?: string;
  /** Classes de l'icône du déclencheur (taille/couleur selon l'endroit d'usage). */
  iconClassName?: string;
  /** Conservé pour compatibilité d'API ; ignoré avec le panneau bas. */
  contentClassName?: string;
  /** Titre optionnel affiché en haut du panneau. */
  title?: string;
}

interface OverflowMenuSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  items: OverflowMenuItem[];
  title?: string;
}

/**
 * Panneau bas d'actions (Partager, Recadrer, Libérer…), fermable d'un swipe vers le bas.
 * Rendu en frère des fiches plein écran (z 1400/1401) pour ne jamais entrer en conflit
 * avec le geste de glissement d'un tiroir parent.
 */
export function OverflowMenuSheet({
  open,
  onOpenChange,
  label,
  items,
  title,
}: OverflowMenuSheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[1400] bg-foreground/40 backdrop-blur-sm" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[1401] rounded-t-3xl bg-background pb-[calc(1.5rem+env(safe-area-inset-bottom))] outline-none"
        >
          <Drawer.Title className="sr-only">{title ?? label}</Drawer.Title>
          <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-muted" />
          <div className="px-3 py-3">
            {title && (
              <h2 className="px-3 pb-2 text-sm font-display font-semibold text-muted-foreground">{title}</h2>
            )}
            <ul className="divide-y divide-border/60">
              {items.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenChange(false);
                      item.onSelect();
                    }}
                    className={`flex w-full select-none items-center gap-3 px-3 py-3.5 text-left text-[15px] font-display font-medium outline-none transition-colors active:bg-muted ${
                      item.tone === 'destructive' ? 'text-destructive' : 'text-foreground'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/**
 * Bouton « ⋯ » ouvrant une fenêtre basse d'actions (Renommer, Supprimer…),
 * fermable d'un swipe vers le bas. Liste à plat, sans encadré.
 * Le panneau est porté au-dessus des fiches plein écran (z 1400/1401).
 */
export function OverflowMenu({
  label,
  items,
  triggerClassName,
  iconClassName,
  title,
}: OverflowMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={
          triggerClassName ??
          'p-2 rounded-full bg-background/70 backdrop-blur-md border border-border/50 hover:bg-background transition-colors'
        }
      >
        <MoreHorizontal className={iconClassName ?? 'w-4 h-4 text-foreground'} aria-hidden="true" />
      </button>
      <OverflowMenuSheet
        open={open}
        onOpenChange={setOpen}
        label={label}
        items={items}
        title={title}
      />
    </>
  );
}

export default OverflowMenu;
