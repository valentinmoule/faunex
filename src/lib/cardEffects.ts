export type EffectCategory = 'appearance' | 'holographic' | 'contour';
export type EffectKind = 'style' | 'holographic';
export interface CardEffect { id: string; category: EffectCategory; depth?: boolean }
export const CARD_EFFECTS: CardEffect[] = [
  {
    "id": "golden-bounce",
    "category": "appearance"
  },
  {
    "id": "morning-mist",
    "category": "appearance"
  },
  {
    "id": "leaves",
    "category": "appearance"
  },
  {
    "id": "macro",
    "category": "appearance"
  },
  {
    "id": "bloom",
    "category": "appearance"
  },
  {
    "id": "wild-impact",
    "category": "appearance"
  },
  {
    "id": "field-notebook",
    "category": "appearance"
  },
  {
    "id": "gold-dust",
    "category": "appearance"
  },
  {
    "id": "cosmos",
    "category": "holographic"
  },
  {
    "id": "prism",
    "category": "holographic"
  },
  {
    "id": "aurora",
    "category": "holographic"
  },
  {
    "id": "sunset",
    "category": "holographic"
  },
  {
    "id": "crystal",
    "category": "holographic"
  },
  {
    "id": "water",
    "category": "holographic"
  },
  {
    "id": "natural-depth",
    "category": "holographic",
    "depth": true
  },
  {
    "id": "prism-depth",
    "category": "holographic",
    "depth": true
  },
  {
    "id": "gold-thread",
    "category": "contour"
  },
  {
    "id": "botanical",
    "category": "contour"
  },
  {
    "id": "frosted-glass",
    "category": "contour"
  },
  {
    "id": "watercolor",
    "category": "contour"
  },
  {
    "id": "atlas",
    "category": "contour"
  },
  {
    "id": "dew",
    "category": "contour"
  },
  {
    "id": "bronze",
    "category": "contour"
  },
  {
    "id": "firefly",
    "category": "contour"
  }
];
export type CardEffectSelection = Partial<Record<EffectCategory, string>>;
export const effectById = (id?: string | null) => CARD_EFFECTS.find(e => e.id === id);
export interface EffectVoucher { id: string; kind: EffectKind; category: EffectCategory | null; source: string; consumed_capture_id: string | null; effect_id: string | null; consumed_at: string | null }
export const canUseVoucher = (v: EffectVoucher, e: CardEffect) => !v.consumed_at && v.kind === (e.category === 'holographic' ? 'holographic' : 'style') && (!v.category || v.category === e.category);
export const hasAttachedEffect = (v: EffectVoucher, captureId: string, effectId: string) => v.consumed_capture_id === captureId && v.effect_id === effectId;
