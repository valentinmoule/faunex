export type EffectCategory = 'appearance' | 'holographic' | 'contour';
export type EffectKind = 'style' | 'holographic';
export interface CardEffect { id: string; category: EffectCategory }
const list = (category: EffectCategory, ids: string[]): CardEffect[] => ids.map(id => ({ id, category }));
export const CARD_EFFECTS: CardEffect[] = [
  ...list('appearance', ['golden-bounce', 'morning-mist', 'leaves', 'macro', 'coin-flip', 'wild-impact', 'field-notebook', 'gold-dust']),
  ...list('holographic', ['cosmos', 'prism', 'aurora', 'sunset', 'crystal', 'water', 'radiant', 'nacre']),
  ...list('contour', ['gold-thread', 'botanical', 'frosted-glass', 'watercolor', 'atlas', 'dew', 'bronze', 'firefly']),
];
export type CardEffectSelection = Partial<Record<EffectCategory, string>>;
export const effectById = (id?: string | null) => CARD_EFFECTS.find(e => e.id === id);
export interface EffectVoucher { id: string; kind: EffectKind; category: EffectCategory | null; source: string; consumed_capture_id: string | null; effect_id: string | null; consumed_at: string | null }
export const canUseVoucher = (v: EffectVoucher, e: CardEffect) => !v.consumed_at && v.kind === (e.category === 'holographic' ? 'holographic' : 'style') && (v.category === e.category || (e.category === 'holographic' && !v.category));
export const hasAttachedEffect = (v: EffectVoucher, captureId: string, effectId: string) => v.consumed_capture_id === captureId && v.effect_id === effectId;
/** A chosen contour engraves a pattern on the rarity frame, whose colour stays; without one the rarity (or collector) frame stays. */
/** A shiny card has no frame at all unless its owner chose a contour. */
export const cardFrameClass = (rarityClass: string, contour: string | undefined, winner: boolean, shiny = false) =>
  contour ? `holo-frame holo-frame--${rarityClass} fx-frame fx-frame--${contour}` : shiny ? 'shiny-frameless' : winner ? 'collector-card' : `holo-frame holo-frame--${rarityClass}`;
