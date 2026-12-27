import { normalizeCategory } from '@/lib/bestiary';
import { normalizeRarity } from '@/data/mockData';

export interface ThemedCollection {
  id: string;
  title: string;
  title_en: string | null;
  description: string | null;
  cover_url: string | null;
  species_names: string[];
  rule_categories: string[];
  rule_rarities: string[];
  rule_keywords: string[];
  starts_at: string | null;
  ends_at: string | null;
  published: boolean;
  sort_order: number;
  event_kind?: 'collection' | 'advent';
  calendar_year?: number | null;
  calendar_days?: import('./advent').AdventChallenge[];
  final_badge_xp?: number;
  min_level?: number;
}

export const THEME_PREFIX = 'theme:';

const norm = (v: string) =>
  v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'-]/g, ' ').replace(/\s+/g, ' ').trim();

/** Visible now: published and within its optional date window. */
export const isThemeActive = (c: Pick<ThemedCollection, 'published' | 'starts_at' | 'ends_at'>, now = new Date()) =>
  c.published &&
  (!c.starts_at || new Date(c.starts_at) <= now) &&
  (!c.ends_at || new Date(c.ends_at) > now);

export const hasThemeRules = (c: ThemedCollection) =>
  c.rule_categories.length > 0 || c.rule_rarities.length > 0 || c.rule_keywords.length > 0;

export interface ThemeSpecies {
  name: string;
  scientific_name?: string | null;
  category?: string | null;
  rarity?: string | null;
}

/** Collection-only biological identity. Never merges Bestiary tiles. */
const collectionSpeciesKey = (a: ThemeSpecies) => {
  const scientific = norm(a.scientific_name || '');
  const parts = scientific.split(' ');
  if (parts.length < 2 || !/^[a-z]+ [a-z]+(?: |$)/.test(scientific)
    || ['sp', 'spp', 'species'].includes(parts[1])) return '';
  let binomial = parts.slice(0, 2).join(' ');
  if (binomial === 'canis familiaris') binomial = 'canis lupus';
  if (scientific.startsWith('felis silvestris catus')) binomial = 'felis catus';
  const label = norm(a.name);
  const domestic = /\b(domesticus|domestica|domesticum|familiaris)\b/.test(scientific)
    || /\bdomestique(s)?\b/.test(label);
  // These binomials span wild animals and domestic breeds: keep those separate.
  const wildLabels: Record<string, RegExp> = {
    'sus scrofa': /\bsanglier\b/,
    'anas platyrhynchos': /\bcolvert\b/,
    'anser anser': /\boie cendree\b/,
    'columba livia': /\bpigeon biset\b/,
    'rattus norvegicus': /\b(rat brun|surmulot)\b/,
    'oryctolagus cuniculus': /\b(lapin de garenne|lapin sauvage)\b/,
    'gallus gallus': /\bcoq bankiva\b/,
    'canis lupus': /\bloup\b/,
  };
  const wild = wildLabels[binomial];
  return wild ? `${binomial}:${!domestic && wild.test(label) ? 'wild' : 'domestic'}` : binomial;
};

const slotMatcher = (label: string, catalogue: readonly ThemeSpecies[]) => {
  const name = norm(label);
  const reference = catalogue.find((a) => norm(a.name) === name || norm(a.scientific_name || '') === name);
  const key = reference ? collectionSpeciesKey(reference) : '';
  return (a: ThemeSpecies) => norm(a.name) === name || norm(a.scientific_name || '') === name
    || (!!key && collectionSpeciesKey(a) === key);
};

/** One slot per authored name; display the latest eligible captured card. */
export function themeSlots<T extends ThemeSpecies & { captured: boolean; captureData?: { discoveredAt: string } }>(
  c: ThemedCollection, animals: readonly T[],
): T[] {
  const slots: T[] = [];
  const covered = new Set<T>();
  const byName = new Map<string, T[]>();
  const byKey = new Map<string, T[]>();
  const add = (map: Map<string, T[]>, key: string, animal: T) => {
    if (key) map.set(key, [...(map.get(key) || []), animal]);
  };
  for (const animal of animals) {
    add(byName, norm(animal.name), animal);
    add(byName, norm(animal.scientific_name || ''), animal);
    add(byKey, collectionSpeciesKey(animal), animal);
  }
  for (const label of c.species_names) {
    const exact = byName.get(norm(label)) || [];
    const key = exact[0] ? collectionSpeciesKey(exact[0]) : '';
    const matches = [...new Set([...exact, ...(key ? byKey.get(key) || [] : [])])];
    matches.forEach((a) => covered.add(a));
    const captured = matches.filter((a) => a.captured).sort((a, b) =>
      (b.captureData?.discoveredAt || '').localeCompare(a.captureData?.discoveredAt || ''));
    const card = captured[0] || matches.find((a) => norm(a.name) === norm(label)) || matches[0];
    if (card) slots.push(card);
  }
  if (hasThemeRules(c)) {
    const ruleMatch = themeMatcher({ ...c, species_names: [] });
    slots.push(...animals.filter((a) => !covered.has(a) && ruleMatch(a)));
  }
  return slots;
}

/**
 * A species belongs to a themed collection when it is listed by name, or when it
 * satisfies every rule family that is set (category AND rarity AND keyword).
 */
export const themeMatcher = (c: ThemedCollection, catalogue: readonly ThemeSpecies[] = []) => {
  const names = new Set(c.species_names.map(norm));
  const slots = c.species_names.map((label) => slotMatcher(label, catalogue));
  const cats = c.rule_categories.map((x) => normalizeCategory(x));
  const rarities = new Set(c.rule_rarities);
  const keywords = c.rule_keywords.map(norm).filter(Boolean);
  const ruled = hasThemeRules(c);
  return (a: { name: string; scientific_name?: string | null; category?: string | null; rarity?: string | null }) => {
    if (names.has(norm(a.name)) || (a.scientific_name && names.has(norm(a.scientific_name)))) return true;
    if (slots.some((match) => match(a))) return true;
    if (!ruled) return false;
    if (cats.length && !cats.includes(normalizeCategory(a.category || ''))) return false;
    if (rarities.size && !rarities.has(normalizeRarity(a.rarity))) return false;
    if (keywords.length) {
      const label = norm(`${a.name} ${a.scientific_name || ''}`);
      if (!keywords.some((k) => label.includes(k))) return false;
    }
    return true;
  };
};

export const themeTitle = (c: ThemedCollection, lang: string) =>
  lang.startsWith('en') && c.title_en ? c.title_en : c.title;

/** A booster opens once the explorer reaches its required level. */
export const isBoosterUnlocked = (minLevel: number | null | undefined, level: number) => level >= Math.max(1, minLevel ?? 1);
