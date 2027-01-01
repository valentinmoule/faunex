import { IS_NATIVE_APP } from '@/lib/platform';

export type SeasonPlace = { lat?: number; lng?: number; country?: string };
export type SeasonData = { months: number[]; total: number; scope: 'local' | 'country'; country?: string; firstYear: number; lastYear: number };
type Facet = { field: string; counts: { name: string; count: number }[] };
const API = 'https://api.gbif.org/v1';

/** Conservative display gate, not a guarantee of unbiased sampling. */
export function seasonalMonths(facets: Facet[]): { months: number[]; total: number } | null {
  const months = Array<number>(12).fill(0);
  for (const entry of facets.find(f => f.field === 'MONTH')?.counts ?? []) {
    const month = Number(entry.name);
    if (Number.isInteger(month) && month >= 1 && month <= 12 && Number.isFinite(entry.count) && entry.count > 0) months[month - 1] += entry.count;
  }
  const total = months.reduce((a, b) => a + b, 0);
  const years = new Set((facets.find(f => f.field === 'YEAR')?.counts ?? []).filter(c => c.count > 0 && /^\d{4}$/.test(c.name)).map(c => c.name));
  return total >= 100 && years.size >= 3 ? { months, total } : null;
}

export function exactAnimalKey(taxon: { matchType?: string; rank?: string; kingdom?: string; acceptedUsageKey?: number; usageKey?: number }): number | null {
  const key = taxon.acceptedUsageKey || taxon.usageKey;
  return taxon.matchType === 'EXACT' && taxon.rank === 'SPECIES' && taxon.kingdom === 'Animalia' && Number.isInteger(key) && key! > 0 ? key! : null;
}

/** A device locale is only a country suggestion, never proof of location. */
export function deviceCountry(languages: readonly string[]): string | undefined {
  for (const language of languages) {
    try { const region = new Intl.Locale(language).region; if (region && /^[A-Z]{2}$/.test(region)) return region; } catch { /* Unknown locale. */ }
  }
}

async function json(url: string, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 8000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('SEASON_DATA_UNAVAILABLE');
    return await response.json();
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

/** Never triggers a permission prompt when opening a species sheet. */
export async function seasonPlace(): Promise<SeasonPlace> {
  const country = deviceCountry(navigator.languages || [navigator.language]);
  try {
    let coords: { latitude: number; longitude: number };
    if (IS_NATIVE_APP) {
      const { Geolocation } = await import('@capacitor/geolocation');
      const permission = await Geolocation.checkPermissions();
      if (permission.location !== 'granted' && permission.coarseLocation !== 'granted') return { country };
      coords = (await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 4000, maximumAge: 300000 })).coords;
    } else {
      if (!navigator.geolocation || !navigator.permissions || (await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return { country };
      coords = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(p => resolve(p.coords), reject, { enableHighAccuracy: false, timeout: 4000, maximumAge: 300000 }));
    }
    // Only an approximate area is sent to observation services, never a capture or user ID.
    const lat = Math.round(coords.latitude * 10) / 10;
    const lng = Math.round(coords.longitude * 10) / 10;
    let locatedCountry: string | undefined;
    try {
      const place = await json(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=3`);
      const code = place.address?.country_code?.toUpperCase();
      if (/^[A-Z]{2}$/.test(code ?? '')) locatedCountry = code;
    } catch { /* Do not substitute the device country for an unresolved real position. */ }
    return { lat, lng, country: locatedCountry };
  } catch { return { country }; }
}

export function localGeometry(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
  const dx = Math.min(12, 1 / Math.cos(lat * Math.PI / 180));
  const west = Math.max(-180, lng - dx), east = Math.min(180, lng + dx);
  const south = Math.max(-90, lat - 1), north = Math.min(90, lat + 1);
  return `POLYGON((${west} ${south},${east} ${south},${east} ${north},${west} ${north},${west} ${south}))`;
}

export async function loadSeasonality(scientificName: string, place: SeasonPlace, signal?: AbortSignal): Promise<SeasonData | null> {
  if (!place.country && (place.lat == null || place.lng == null)) return null;
  const taxon = await json(`${API}/species/match?${new URLSearchParams({ name: scientificName, strict: 'true', kingdom: 'Animalia' })}`, signal);
  const key = exactAnimalKey(taxon);
  if (!key) return null;
  const lastYear = new Date().getFullYear() - 1, firstYear = lastYear - 9;
  const read = async (scope: 'local' | 'country', geometry?: string): Promise<SeasonData | null> => {
    const params = new URLSearchParams({ taxonKey: String(key), limit: '0', facetLimit: '100', month: '1,12', year: `${firstYear},${lastYear}`, occurrenceStatus: 'PRESENT', hasCoordinate: 'true', hasGeospatialIssue: 'false', basisOfRecord: 'HUMAN_OBSERVATION' });
    params.append('basisOfRecord', 'MACHINE_OBSERVATION');
    params.append('facet', 'month'); params.append('facet', 'year');
    if (geometry) params.set('geometry', geometry);
    else if (place.country && /^[A-Z]{2}$/.test(place.country)) params.set('country', place.country);
    else return null; // Never query the whole world.
    const result = await json(`${API}/occurrence/search?${params}`, signal);
    const data = seasonalMonths(result.facets ?? []);
    return data ? { ...data, scope, country: place.country, firstYear, lastYear } : null;
  };
  const geometry = place.lat != null && place.lng != null ? localGeometry(place.lat, place.lng) : null;
  if (geometry) {
    const local = await read('local', geometry);
    if (local) return local;
  }
  return place.country ? read('country') : null;
}

/** Bounded cubic interpolation: no invented negative values or overshoot. */
export function seasonalCurve(months: number[]) {
  const max = Math.max(1, ...months);
  const points = months.map((value, index) => ({ x: 12 + index * 28, y: 140 - value / max * 108 }));
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], mid = (a.x + b.x) / 2;
    path += ` C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`;
  }
  return { path, area: `${path} L 320 152 L 12 152 Z`, points };
}
