import { supabase } from '@/integrations/supabase/client';

/**
 * Atlas vivant : mailles hexagonales (projection Mercator, pointe en haut).
 * Le calcul de maille fait foi côté base (`atlas_hex`) ; ici on ne fait que dessiner.
 */

export const ATLAS_MIN_SIZE = 0.02;
const MAX_STEPS = 8;
const SQRT3 = Math.sqrt(3);
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

const mercatorY = (lat: number) => deg(Math.log(Math.tan(Math.PI / 4 + rad(Math.max(-85, Math.min(85, lat))) / 2)));
const inverseMercatorY = (y: number) => deg(2 * Math.atan(Math.exp(rad(y))) - Math.PI / 2);

/** Taille de maille pour un zoom : ~30 px à l'écran, jamais sous la précision des captures (1 km). */
export const atlasSizeForZoom = (zoom: number): number =>
  ATLAS_MIN_SIZE * 2 ** Math.max(0, Math.min(MAX_STEPS, 11 - Math.floor(zoom)));

export interface AtlasCell {
  q: number;
  r: number;
  species: number;
  observations: number;
  mine: number;
  fresh: boolean;
}

export interface AtlasSpecies {
  name: string;
  scientific_name: string | null;
  category: string | null;
  rarity: string | null;
  observations: number;
  mine: boolean;
  last_seen: string;
}

export interface AtlasCellDetail {
  observations: number;
  explorers: number;
  species_total: number;
  mine: number;
  place: string | null;
  months: number[];
  species: AtlasSpecies[];
}

export const hexOf = (lat: number, lng: number, size: number): { q: number; r: number } => {
  const y = mercatorY(lat);
  const q = ((SQRT3 / 3) * lng - y / 3) / size;
  const r = ((2 * y) / 3) / size;
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq + 0, r: rr + 0 };
};

export const hexCenter = (q: number, r: number, size: number): { lat: number; lng: number } => ({
  lng: size * SQRT3 * (q + r / 2),
  lat: inverseMercatorY(size * 1.5 * r),
});

/** Anneau fermé [lng, lat] de la maille. */
export const hexRing = (q: number, r: number, size: number): [number, number][] => {
  const cx = size * SQRT3 * (q + r / 2);
  const cy = size * 1.5 * r;
  const ring: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = rad(30 + 60 * i);
    ring.push([cx + size * Math.cos(a), inverseMercatorY(cy + size * Math.sin(a))]);
  }
  ring.push(ring[0]);
  return ring;
};

export const hexPolygon = (q: number, r: number, size: number) => ({
  type: 'Polygon' as const,
  coordinates: [hexRing(q, r, size)],
});

export const cellsToGeoJSON = (cells: AtlasCell[], size: number) => ({
  polygons: {
    type: 'FeatureCollection' as const,
    features: cells.map((c) => ({
      type: 'Feature' as const,
      properties: { q: c.q, r: c.r, species: c.species, mine: c.mine, fresh: c.fresh ? 1 : 0 },
      geometry: hexPolygon(c.q, c.r, size),
    })),
  },
  labels: {
    type: 'FeatureCollection' as const,
    features: cells.map((c) => {
      const p = hexCenter(c.q, c.r, size);
      return {
        type: 'Feature' as const,
        properties: { species: c.species },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      };
    }),
  },
});

export interface AtlasBounds { minLat: number; minLng: number; maxLat: number; maxLng: number }

/** Élargit la vue à un pavé stable pour que les petits déplacements réutilisent la même réponse. */
export const atlasQueryBounds = (b: AtlasBounds, size: number): AtlasBounds => {
  const step = size * 8;
  return {
    minLat: Math.max(-85, Math.floor(b.minLat / step) * step - size * 2),
    minLng: Math.floor(b.minLng / step) * step - size * 2,
    maxLat: Math.min(85, Math.ceil(b.maxLat / step) * step + size * 2),
    maxLng: Math.ceil(b.maxLng / step) * step + size * 2,
  };
};

export const fetchAtlasCells = async (b: AtlasBounds, size: number): Promise<AtlasCell[]> => {
  const { data, error } = await supabase.rpc('atlas_cells', {
    p_min_lat: b.minLat, p_min_lng: b.minLng, p_max_lat: b.maxLat, p_max_lng: b.maxLng, p_size: size,
  });
  if (error) throw error;
  return (data ?? []) as AtlasCell[];
};

export const fetchAtlasCellDetail = async (q: number, r: number, size: number): Promise<AtlasCellDetail | null> => {
  const { data, error } = await supabase.rpc('atlas_cell_detail', { p_q: q, p_r: r, p_size: size });
  if (error) throw error;
  return (data as unknown as AtlasCellDetail | null) ?? null;
};

export interface AtlasImpact {
  eligible: boolean;
  reason?: string;
  place?: string | null;
  first_ever?: boolean;
  first_this_month?: boolean;
  other_observers?: number;
}

/** Message d'impact d'une capture : la phrase la plus forte qui soit vraie, sinon rien. */
export const atlasImpactKey = (impact: AtlasImpact | null): 'firstEver' | 'firstThisMonth' | 'confirmed' | null => {
  if (!impact?.eligible) return null;
  if (impact.first_ever) return 'firstEver';
  if (impact.first_this_month) return 'firstThisMonth';
  return 'confirmed';
};

export const fetchAtlasImpact = async (captureId: string): Promise<AtlasImpact | null> => {
  const { data, error } = await supabase.rpc('atlas_capture_impact', { p_capture_id: captureId });
  if (error) return null;
  return (data as unknown as AtlasImpact | null) ?? null;
};
