import { RARITY_RANK, normalizeRarity, type Rarity } from '@/data/mockData';

/** Une capture approuvée, telle que lue pour le récap. */
export interface RecapCapture {
  animal_name: string;
  scientific_name?: string | null;
  category?: string | null;
  rarity?: string | null;
  image_url?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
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
  photos: number;
  species: number;
  first: RecapSpecies | null;
  categories: Array<{ category: string; species: number }>;
  rarest: RecapSpecies | null;
  holoSpecies: number;
  busiestMonth: { month: number; photos: number } | null;
  months: number[];
  /** Photos de l'année pour le mur défilant (une par espèce, réparties sur l'année). */
  wall: string[];
  /** Terrain parcouru (null si aucune capture localisée). */
  travel: RecapTravel | null;
}

export type TravelArchetype = 'local' | 'regional' | 'traveler';
export interface RecapTravel {
  archetype: TravelArchetype;
  /** Plus grande distance entre deux captures, en km. */
  spanKm: number;
  /** Nombre de lieux distincts (noms saisis ou points espacés de plus d'1 km). */
  places: number;
  favorite: { name: string; photos: number } | null;
  /** Points normalisés 0..1 dans le cadre (x vers l'est, y vers le sud), ordre chronologique. */
  points: Array<{ x: number; y: number }>;
}

const R_EARTH = 6371;
export const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const travelArchetype = (spanKm: number): TravelArchetype =>
  spanKm < 10 ? 'local' : spanKm <= 150 ? 'regional' : 'traveler';

const placeLabel = (loc: string) => loc.split(',')[0].trim();

/** Terrain de l'année : envergure, lieux, spot favori et constellation projetée. */
export const computeTravel = (captures: RecapCapture[]): RecapTravel | null => {
  const geo = captures
    .filter(c => typeof c.latitude === 'number' && typeof c.longitude === 'number' && !(c.latitude === 0 && c.longitude === 0))
    .map(c => ({ lat: c.latitude as number, lng: c.longitude as number }));
  const names = new Map<string, { name: string; photos: number }>();
  captures.forEach(c => {
    const n = placeLabel(c.location || '');
    if (!n) return;
    const k = n.toLocaleLowerCase('fr');
    const e = names.get(k) || { name: n, photos: 0 };
    e.photos += 1; names.set(k, e);
  });
  if (!geo.length && !names.size) return null;
  // Envergure : paires sur un échantillon borné (coût quadratique).
  const sample = geo.length > 300 ? geo.filter((_, i) => i % Math.ceil(geo.length / 300) === 0) : geo;
  let span = 0;
  for (let i = 0; i < sample.length; i++) for (let j = i + 1; j < sample.length; j++) span = Math.max(span, haversineKm(sample[i], sample[j]));
  // Lieux : regroupe les points à moins d'1 km.
  const clusters: Array<{ lat: number; lng: number }> = [];
  sample.forEach(p => { if (!clusters.some(c => haversineKm(c, p) < 1)) clusters.push(p); });
  const favorite = [...names.values()].sort((a, b) => b.photos - a.photos)[0] || null;
  let points: Array<{ x: number; y: number }> = [];
  if (geo.length) {
    const midLat = geo.reduce((s, p) => s + p.lat, 0) / geo.length;
    const k = Math.cos((midLat * Math.PI) / 180);
    const xs = geo.map(p => p.lng * k), ys = geo.map(p => -p.lat);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const ext = Math.max(maxX - minX, maxY - minY) || 1;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    points = geo.map((_, i) => ({ x: 0.5 + (xs[i] - cx) / ext * 0.84, y: 0.5 + (ys[i] - cy) / ext * 0.84 }));
    if (geo.length === 1 || ext < 1e-6) points = points.map(() => ({ x: 0.5, y: 0.5 }));
    if (points.length > 80) points = points.filter((_, i) => i % Math.ceil(points.length / 80) === 0);
  }
  return {
    archetype: travelArchetype(span),
    spanKm: Math.round(span),
    places: Math.max(clusters.length, names.size),
    favorite,
    points,
  };
};

const parisParts = (iso: string) => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date(iso));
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
  category: c.category || '',
  location: c.location || '',
  date: c.created_at,
});

/** Statistiques de l'année : une espèce = un nom commun (règle de la tuile unique). */
export const computeYearRecap = (captures: RecapCapture[], year: number): YearRecap => {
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
  species.forEach(s => { const k = s.category || ''; if (k) catCounts.set(k, (catCounts.get(k) || 0) + 1); });
  const categories = [...catCounts.entries()].map(([category, n]) => ({ category, species: n }))
    .sort((a, b) => b.species - a.species);
  const rarest = species.slice().sort((a, b) =>
    (RARITY_RANK[normalizeRarity(b.rarity)] ?? 0) - (RARITY_RANK[normalizeRarity(a.rarity)] ?? 0)
    || a.created_at.localeCompare(b.created_at))[0];
  const max = Math.max(0, ...months);
  return {
    year,
    photos: inYear.length,
    species: species.length,
    first: species[0] ? toSpecies(species[0]) : null,
    categories,
    rarest: rarest ? toSpecies(rarest) : null,
    holoSpecies: species.filter(s => (RARITY_RANK[normalizeRarity(s.rarity)] ?? 0) >= RARITY_RANK.very_rare).length,
    busiestMonth: max > 0 ? { month: months.indexOf(max) + 1, photos: max } : null,
    months,
    wall: pickWall(species.map(s => s.image_url || '').filter(Boolean)),
    travel: computeTravel(inYear),
  };
};

/** Échantillon régulier d'au plus `max` photos. */
export const pickWall = (images: string[], max = 24): string[] => {
  if (images.length <= max) return images;
  const step = images.length / max;
  return Array.from({ length: max }, (_, i) => images[Math.floor(i * step)]);
};

/** Rang maximum pour être « pionnier » d'une espèce. */
export const PIONEER_MAX_RANK = 10;
