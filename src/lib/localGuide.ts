import { supabase } from '@/integrations/supabase/client';

/**
 * Guide local (Terrain) : ce qu'on peut voir autour d'un point, et quand.
 * Tout vient de l'inventaire des observations sauvages, calculé en base.
 */

export interface GuideSpecies {
  name: string;
  scientific_name: string | null;
  category: string | null;
  rarity: string | null;
  observations: number;
  last_seen: string | null;
  mine: boolean;
  image_url: string | null;
}

export interface LocalGuide {
  radius_km: number;
  month: number;
  place: string | null;
  species_total: number;
  species_month: number;
  mine_month: number;
  species: GuideSpecies[];
}

export type GuideStatus = 'frequent' | 'seen' | 'possible' | 'absent' | 'domestic' | 'unknown';

export interface GuideSpot { lat: number; lng: number; n: number }

export interface GuideSpeciesDetail {
  name: string;
  scientific_name: string | null;
  category: string | null;
  rarity: string | null;
  status: GuideStatus;
  radius_km: number;
  observations: number;
  observers: number;
  last_seen: string | null;
  months: number[];
  months_scope: 'region' | 'country' | 'all';
  mine: boolean;
  image_url: string | null;
  spot_count: number;
  spot_km: number;
  spots_locked: boolean;
  spots: GuideSpot[];
}

export interface GuideSearchHit {
  name: string;
  scientific_name: string | null;
  category: string | null;
  rarity: string | null;
  observations: number;
}

/** Position arrondie au kilomètre : même réponse réutilisée pour de petits déplacements. */
export const guidePoint = (p: [number, number]): [number, number] => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];

export const fetchLocalGuide = async (p: [number, number]): Promise<LocalGuide | null> => {
  const { data, error } = await supabase.rpc('local_guide', { p_lat: p[0], p_lng: p[1] });
  if (error) throw error;
  return (data as unknown as LocalGuide | null) ?? null;
};

export const fetchGuideSpecies = async (name: string, p: [number, number]): Promise<GuideSpeciesDetail | null> => {
  const { data, error } = await supabase.rpc('local_guide_species', { p_name: name, p_lat: p[0], p_lng: p[1] });
  if (error) throw error;
  return (data as unknown as GuideSpeciesDetail | null) ?? null;
};

export const searchGuide = async (query: string, p: [number, number]): Promise<GuideSearchHit[]> => {
  const { data, error } = await supabase.rpc('local_guide_search', { p_query: query, p_lat: p[0], p_lng: p[1] });
  if (error) throw error;
  return ((data as unknown as GuideSearchHit[] | null) ?? []);
};

/**
 * Meilleure période d'observation : les mois voisins du pic qui atteignent au moins la moitié de celui-ci.
 * Renvoie des index de mois (0 = janvier), `null` sans observation, `'year'` quand presque toute l'année convient.
 */
export const bestPeriod = (months: number[]): { from: number; to: number } | 'year' | null => {
  const peak = Math.max(0, ...months);
  if (months.length !== 12 || peak === 0) return null;
  const top = months.indexOf(peak);
  const good = (i: number) => months[((i % 12) + 12) % 12] >= peak / 2;
  let from = top;
  let to = top;
  while (to - from < 11 && good(from - 1)) from -= 1;
  while (to - from < 11 && good(to + 1)) to += 1;
  if (to - from >= 9) return 'year';
  return { from: ((from % 12) + 12) % 12, to: to % 12 };
};

/** Carré d'environ 12 km autour d'un point, pour interroger les observations publiques. */
export const guideSquare = (p: [number, number], km = 12) => {
  const dLat = km / 111;
  const dLng = km / (111 * Math.max(0.1, Math.cos((p[0] * Math.PI) / 180)));
  const [lat, lng] = p;
  return {
    type: 'Polygon' as const,
    coordinates: [[[lng - dLng, lat - dLat], [lng + dLng, lat - dLat], [lng + dLng, lat + dLat], [lng - dLng, lat + dLat], [lng - dLng, lat - dLat]]],
  };
};

export const formatKm = (km: number) => (km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${km.toFixed(km < 10 ? 1 : 0).replace('.', ',')} km`);
