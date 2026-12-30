import type { CardEffectSelection } from '@/lib/cardEffects';

/** Original photo and names stay untouched. All layers share the card's spring variables. */
export function CardEffectLayers({ effects, cutoutUrl }: { effects: CardEffectSelection; cutoutUrl?: string | null }) {
  const holographic = effects.holographic;
  const depth = holographic?.endsWith('depth');
  return <>
    {holographic && <div aria-hidden="true" className={`fx-foil fx-foil--${holographic} ${depth && cutoutUrl ? 'fx-foil--behind' : ''}`}>
      <span className="fx-foil-texture" /><span className="fx-foil-light" /><span className="fx-foil-grain" />
    </div>}
    {depth && cutoutUrl && <img aria-hidden="true" alt="" draggable={false} src={cutoutUrl} className="fx-subject" />}
    {effects.contour && <div aria-hidden="true" className={`fx-border fx-border--${effects.contour}`}><i /><i /><i /><i /></div>}
    {effects.appearance && <div aria-hidden="true" className={`fx-entry fx-entry--${effects.appearance}`}>
      <span /><span /><span /><span /><span /><span /><span /><span />
    </div>}
  </>;
}
