/** Display equivalent of the server's profile_total_xp / xp_needed_for_level.
 * Stored XP is progress within the current level, not lifetime XP.
 */
export function headerXpTotals(level: number, xp: number, next: number) {
  let previousLevels = 0;
  const firstLevels = [100, 180, 280, 400];
  for (let l = 1; l < level; l++) {
    previousLevels += l <= 4 ? firstLevels[l - 1] : 400 + (l - 4) * 125;
  }
  return { total: previousLevels + xp, target: previousLevels + next };
}

/** Keep the requested K suffix in both languages, even above a million. */
export function formatHeaderXp(xp: number, locale: string): string {
  if (xp < 1000) return String(xp);
  return `${new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 1 }).format(xp / 1000)}K`;
}