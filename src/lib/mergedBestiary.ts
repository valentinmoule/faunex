import { CHIP_ALL, CHIP_FAVORITES } from '@/components/CategoryChipRow';
import { normalizeCategory } from '@/lib/bestiary';

type Species = { name: string; category?: string | null; captured?: boolean };

/**
 * Bestiaire fusionné : les captures de l'explorateur s'affichent d'abord,
 * puis les espèces qu'il lui reste à découvrir, avec les mêmes pastilles.
 * Une espèce déjà capturée n'apparaît jamais une seconde fois dans la suite,
 * et un filtre de localisation ne garde que les captures (seules à avoir un lieu).
 */
export function undiscoveredSpecies<T extends Species>(
  animals: T[],
  opts: { chip: string; isFavorite: (name: string) => boolean; capturedNames: Set<string>; capturesOnly: boolean },
): T[] {
  if (opts.capturesOnly) return [];
  return animals.filter((a) => {
    if (a.captured || opts.capturedNames.has(a.name.trim().toLowerCase())) return false;
    if (opts.chip === CHIP_ALL) return true;
    if (opts.chip === CHIP_FAVORITES) return opts.isFavorite(a.name);
    return normalizeCategory(a.category || '') === opts.chip;
  });
}

/** Tri des espèces à découvrir : « récentes » et « ordre perso » n'existent que pour les captures. */
export function discoverSortFor(mineSort: string): 'alpha' | 'number' | 'rarity' | 'popularity' {
  return mineSort === 'alpha' || mineSort === 'rarity' || mineSort === 'popularity' ? mineSort : 'number';
}

/** L'ancien onglet « Bestiaire » (`tab=categories`) ouvre désormais la vue fusionnée. */
export function resolveCollectionTab<T extends string>(tab: string | null, known: readonly T[]): T | 'mine' {
  if (!tab || tab === 'categories') return 'mine';
  return (known as readonly string[]).includes(tab) ? (tab as T) : 'mine';
}
