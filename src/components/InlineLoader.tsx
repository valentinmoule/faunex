import { cn } from '@/lib/utils';

interface InlineLoaderProps {
  /** Texte lu par les lecteurs d'écran (et affiché si `showLabel`). */
  label: string;
  showLabel?: boolean;
  className?: string;
}

/** Chargement discret et commun à toute l'app : trois points qui rebondissent. */
export function InlineLoader({ label, showLabel = false, className }: InlineLoaderProps) {
  return (
    <div role="status" aria-live="polite" className={cn('flex flex-col items-center justify-center gap-3 py-12', className)}>
      <span className="ds-loader" aria-hidden><i /><i /><i /></span>
      <span className={showLabel ? 'ds-meta' : 'sr-only'}>{label}</span>
    </div>
  );
}

export default InlineLoader;
