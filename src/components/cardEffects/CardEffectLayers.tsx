import type { CardEffectSelection } from '@/lib/cardEffects';

/** Particles and light of an appearance. The foil lives in HolographicCard, the contour on the card frame. */
export function CardEffectLayers({ effects }: { effects: CardEffectSelection }) {
  if (!effects.appearance) return null;
  return <div aria-hidden="true" className={`fx-entry fx-entry--${effects.appearance}`}>
    {Array.from({ length: 12 }, (_, i) => <span key={i} />)}
  </div>;
}
