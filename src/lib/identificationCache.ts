/**
 * Le cache d'identification ne doit jamais contenir de photo : les data URL
 * JPEG remplissent rapidement le quota localStorage et empêchent ensuite la
 * sauvegarde de la session d'authentification.
 */
export const IDENTIFICATION_CACHE_KEY = 'faunex.identify.cache.v1';
export const IDENTIFICATION_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
export const IDENTIFICATION_CACHE_MAX = 60;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Retire la photo du résultat renvoyé par l'IA avant sa persistance locale. */
export const withoutAnalyzedImage = <T extends { analyzed_image?: string }>(animal: T): T => {
  if (!('analyzed_image' in animal)) return animal;
  const copy = { ...animal };
  delete copy.analyzed_image;
  return copy;
};

/**
 * Nettoie les caches créés par les versions précédentes. Appelé avant le
 * rendu de l'app pour libérer le quota avant le rafraîchissement de session.
 */
export const purgeLocalIdentificationCache = (): void => {
  try {
    const raw = localStorage.getItem(IDENTIFICATION_CACHE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      localStorage.removeItem(IDENTIFICATION_CACHE_KEY);
      return;
    }

    const now = Date.now();
    let changed = false;
    const entries = Object.entries(parsed).flatMap(([hash, value]) => {
      if (!isRecord(value) || typeof value.at !== 'number' || !isRecord(value.outcome)) {
        changed = true;
        return [];
      }
      if (now - value.at > IDENTIFICATION_CACHE_TTL) {
        changed = true;
        return [];
      }

      let entry = value;
      const outcome = value.outcome;
      if (outcome.status === 'identified' && isRecord(outcome.animal) && 'analyzed_image' in outcome.animal) {
        const animal = { ...outcome.animal };
        delete animal.analyzed_image;
        entry = { ...value, outcome: { ...outcome, animal } };
        changed = true;
      }
      return [[hash, entry] as const];
    });

    entries.sort((a, b) => Number(b[1].at) - Number(a[1].at));
    if (entries.length > IDENTIFICATION_CACHE_MAX) {
      entries.length = IDENTIFICATION_CACHE_MAX;
      changed = true;
    }
    if (!changed) return;

    const serialized = JSON.stringify(Object.fromEntries(entries));
    try {
      localStorage.setItem(IDENTIFICATION_CACHE_KEY, serialized);
    } catch {
      // Si le navigateur refuse même l'écriture allégée, supprimer ce cache
      // optionnel libère immédiatement l'espace nécessaire à la session.
      try { localStorage.removeItem(IDENTIFICATION_CACHE_KEY); } catch { /* stockage indisponible */ }
    }
  } catch {
    // Le cache est purement optionnel ; un stockage bloqué ne doit pas
    // empêcher l'application de démarrer.
  }
};
