/** Une capture suggérée est glissée après chaque groupe de 4 captures d'abonnements. */
export const SUGGEST_EVERY = 4;

/**
 * Nombre de suggestions à demander pour une page du fil : une toutes les 4 captures
 * d'abonnements tant qu'il en reste, puis de quoi compléter la page quand les
 * abonnements sont épuisés (ou absents).
 */
export function suggestionsWanted(followedCount: number, followedHasMore: boolean, pageSize: number): number {
  const woven = Math.floor(followedCount / SUGGEST_EVERY);
  return followedHasMore ? woven : Math.max(woven, pageSize - followedCount);
}

/** Abonnements en priorité, suggestions intercalées, le reste des suggestions en relais à la fin. */
export function mixFeed<T>(followed: T[], suggested: T[]): T[] {
  const out: T[] = [];
  let next = 0;
  followed.forEach((post, index) => {
    out.push(post);
    if ((index + 1) % SUGGEST_EVERY === 0 && next < suggested.length) out.push(suggested[next++]);
  });
  return out.concat(suggested.slice(next));
}
