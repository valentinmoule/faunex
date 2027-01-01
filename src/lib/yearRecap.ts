import { RARITY_RANK, normalizeRarity, type Rarity } from '@/data/mockData';
import { normalizeCategory } from '@/lib/bestiary';

/** Une capture approuvée, telle que lue pour le récap. */
export interface RecapCapture {
  animal_name: string;
  scientific_name?: string | null;
  category?: string | null;
  rarity?: string | null;
  image_url?: string | null;
  location?: string | null;
  created_at: string;
}

export interface RecapSpecies {
  name: string;
  scientificName: string;
  image: string;
  rarity: Rarity;
  category: string;
  location: string;
  date: string;
}

export interface YearRecap {
  year: number;
  level: number;
  photos: number;
  species: number;
  first: RecapSpecies | null;
  categories: Array<{ category: string; species: number }>;
  rarest: RecapSpecies | null;
  holoSpecies: number;
  busiestMonth: { month: number; photos: number } | null;
  months: number[];
  /** Photos de l'année pour le mur défilant (une par espèce, réparties sur l'année). */
  wall: RecapSpecies[];
}

/** Un seul formateur : en créer un par capture coûtait l'essentiel du calcul du récap. */
const parisDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric' });
const parisParts = (iso: string) => {
  const parts = parisDate.formatToParts(new Date(iso));
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
};

/**
 * Année du récap affichable à cette date : du 1er décembre au 15 janvier inclus
 * (heure de Paris), sinon null.
 */
export const recapYearFor = (now: Date): number | null => {
  const { year, month, day } = parisParts(now.toISOString());
  if (month === 12) return year;
  if (month === 1 && day <= 15) return year - 1;
  return null;
};

const toSpecies = (c: RecapCapture): RecapSpecies => ({
  name: c.animal_name,
  scientificName: c.scientific_name || '',
  image: c.image_url || '',
  rarity: normalizeRarity(c.rarity),
  category: normalizeCategory(c.category || '').trim(),
  location: c.location || '',
  date: c.created_at,
});

/** Statistiques de l'année : une espèce = un nom commun (règle de la tuile unique). */
export const computeYearRecap = (captures: RecapCapture[], year: number, level = 1): YearRecap => {
  const inYear = captures
    .filter(c => parisParts(c.created_at).year === year)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const firstBySpecies = new Map<string, RecapCapture>();
  const months = new Array(12).fill(0);
  for (const c of inYear) {
    const key = c.animal_name.trim().toLocaleLowerCase('fr');
    if (!firstBySpecies.has(key)) firstBySpecies.set(key, c);
    months[parisParts(c.created_at).month - 1] += 1;
  }
  const species = [...firstBySpecies.values()];
  const catCounts = new Map<string, number>();
  species.forEach(s => {
    const k = normalizeCategory(s.category || '').trim();
    if (k) catCounts.set(k, (catCounts.get(k) || 0) + 1);
  });
  const categories = [...catCounts.entries()].map(([category, n]) => ({ category, species: n }))
    .sort((a, b) => b.species - a.species);
  const rarest = species.slice().sort((a, b) =>
    (RARITY_RANK[normalizeRarity(b.rarity)] ?? 0) - (RARITY_RANK[normalizeRarity(a.rarity)] ?? 0)
    || a.created_at.localeCompare(b.created_at))[0];
  const max = Math.max(0, ...months);
  return {
    year,
    level,
    photos: inYear.length,
    species: species.length,
    first: species[0] ? toSpecies(species[0]) : null,
    categories,
    rarest: rarest ? toSpecies(rarest) : null,
    holoSpecies: species.filter(s => (RARITY_RANK[normalizeRarity(s.rarity)] ?? 0) >= RARITY_RANK.very_rare).length,
    busiestMonth: max > 0 ? { month: months.indexOf(max) + 1, photos: max } : null,
    months,
    wall: pickWall(species.filter(s => s.image_url).map(toSpecies)),
  };
};

/** Échantillon régulier d'au plus `max` photos. */
export const pickWall = <T,>(images: T[], max = 24): T[] => {
  if (images.length <= max) return images;
  const step = images.length / max;
  return Array.from({ length: max }, (_, i) => images[Math.floor(i * step)]);
};

/** Rang maximum pour être « pionnier » d'une espèce. */
export const PIONEER_MAX_RANK = 10;

/** Attach only the owner's exact-name approved photos; never infer an identity. */
export const attachPioneerPhotos = (captures: RecapCapture[], pioneers: Array<{ animal_name: string; rank: number }>) =>
  pioneers.filter(p => p.rank <= PIONEER_MAX_RANK).map(p => ({
    ...p,
    image: captures.find(c => c.image_url && c.animal_name.trim().toLocaleLowerCase('fr') === p.animal_name.trim().toLocaleLowerCase('fr'))?.image_url || '',
  }));
