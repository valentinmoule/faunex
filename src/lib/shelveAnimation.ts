import type { Rarity } from '@/data/mockData';
/**
 * Helpers to coordinate the "card shelving into the bestiary binder" animation
 * across the Capture → Bestiaire navigation.
 *
 * The Capture page stores the just-captured animal info, then navigates to
 * /bestiaire. The Bestiaire page reads it on mount, opens the right category,
 * scrolls to the slot, and plays a glide+flash animation.
 */

const STORAGE_KEY = 'faunex:pending-shelve';
// Relais éphémère uniquement : la capture enregistrée reste sur Lovable Cloud.
let memoryFallback: PendingShelve | null = null;

export interface PendingShelve {
  animalName: string;
  scientificName?: string | null;
  category: string;
  rarity: Rarity;
  imageUrl: string;
  /** XP réellement accordés pour cette nouvelle capture (0 lors d'un remplacement). */
  xpGained?: number;
  /** epoch ms — used to expire stale entries */
  ts: number;
}

/** XP d'une nouvelle photo d'une espèce déjà possédée (serveur `xp_on_capture`). */
export const REOBSERVATION_XP = 0;

/** Bonus d'une capture shiny, identique à celui du déclencheur serveur `xp_on_capture`. */
export const SHINY_BONUS_XP = 100;

/** Même barème que le déclencheur serveur `xp_on_capture`. */
export const captureXpForRarity = (rarity: Rarity): number => {
  switch (rarity) {
    case 'uncommon': return 75;
    case 'rare': return 120;
    case 'very_rare': return 160;
    case 'ultra_rare': return 220;
    case 'illustration_rare': return 300;
    case 'special_rare': return 400;
    case 'hyper_rare': return 550;
    default: return 50;
  }
};

export const setPendingShelve = (data: Omit<PendingShelve, 'ts'>) => {
  const pending = { ...data, ts: Date.now() };
  memoryFallback = null;
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(pending),
    );
  } catch {
    memoryFallback = pending;
  }
};

export const consumePendingShelve = (): PendingShelve | null => {
  const fallback = memoryFallback;
  memoryFallback = null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (fallback) { sessionStorage.removeItem(STORAGE_KEY); return Date.now() - fallback.ts <= 30_000 ? fallback : null; }
    if (!raw) return null;
    sessionStorage.removeItem(STORAGE_KEY);
    const parsed = JSON.parse(raw) as PendingShelve;
    // Expire entries older than 30s — protects against stale state
    if (!parsed.ts || Date.now() - parsed.ts > 30_000) return null;
    return parsed;
  } catch {
    return fallback && Date.now() - fallback.ts <= 30_000 ? fallback : null;
  }
};

export const peekPendingShelve = (): PendingShelve | null => {
  if (memoryFallback) {
    if (Date.now() - memoryFallback.ts <= 30_000) return memoryFallback;
    memoryFallback = null;
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingShelve;
    if (!parsed.ts || Date.now() - parsed.ts > 30_000) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

/** Le nom commun prime ; un binôme partagé ne désigne jamais une autre race. */
export const resolveShelveTarget = (slots: readonly HTMLElement[], shelve: PendingShelve): HTMLElement | null => {
  const name = shelve.animalName.trim().toLocaleLowerCase('fr');
  const sci = shelve.scientificName?.trim().toLowerCase();
  const byName = slots.filter(el => el.dataset.shelveSlot?.trim().toLocaleLowerCase('fr') === name);
  if (byName.length) return byName.find(el => !sci || el.dataset.shelveSci?.trim().toLowerCase() === sci) ?? byName[0];
  const byScientific = sci ? slots.filter(el => el.dataset.shelveSci?.trim().toLowerCase() === sci) : [];
  return byScientific.length === 1 ? byScientific[0] : null;
};

/* ── Coordination avec les autres célébrations (montée de niveau…) ── */
let shelveRunning = false;

export const setShelveRunning = (running: boolean) => {
  shelveRunning = running;
  if (!running && typeof window !== 'undefined') window.dispatchEvent(new Event('faunex:shelve-idle'));
};

/** Un rangement est prévu ou en cours. */
export const isShelveBusy = () => shelveRunning || peekPendingShelve() !== null;

/**
 * Résout quand aucun rangement de carte n'est prévu ni en cours.
 * Petit délai initial : l'XP peut arriver avant que la capture ne programme
 * son rangement. Plafond de sécurité à 35 s.
 */
export const waitForShelveIdle = (initialDelay = 1500): Promise<void> =>
  new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (!isShelveBusy() || Date.now() - start > 35_000) resolve();
      else window.setTimeout(tick, 250);
    };
    window.setTimeout(tick, initialDelay);
  });
