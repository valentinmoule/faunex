import { afterEach, describe, expect, it, vi } from 'vitest';
import { deviceCountry, exactAnimalKey, loadSeasonality, localGeometry, seasonalCurve, seasonalMonths, seasonPlace } from '@/lib/speciesSeasonality';
vi.mock('@/lib/platform', () => ({ IS_NATIVE_APP: false }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const enough = { facets: [{ field: 'MONTH', counts: [{ name: '1', count: 120 }, { name: '7', count: 20 }] }, { field: 'YEAR', counts: [{ name: '2022', count: 50 }, { name: '2023', count: 50 }, { name: '2024', count: 40 }] }] };
const exact = { matchType: 'EXACT', rank: 'SPECIES', kingdom: 'Animalia', usageKey: 9705453 };
const response = (body: object) => ({ ok: true, json: async () => body });

describe('Courbe historique des espèces', () => {
  it('privilégie la zone de l’utilisateur et ne lit pas le pays si elle suffit', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(exact)).mockResolvedValueOnce(response(enough));
    vi.stubGlobal('fetch', fetcher);
    const data = await loadSeasonality('Parus major', { lat: 48.8, lng: 2.3, country: 'FR' });
    expect(data?.scope).toBe('local');
    expect(fetcher).toHaveBeenCalledTimes(2);
    const url = new URL(fetcher.mock.calls[1][0]);
    expect(url.searchParams.get('geometry')).toContain('POLYGON');
    expect(url.searchParams.getAll('facet')).toEqual(['month', 'year']);
    expect(url.searchParams.get('occurrenceStatus')).toBe('PRESENT');
    expect(url.searchParams.get('hasGeospatialIssue')).toBe('false');
  });
  it('se replie au pays si les observations locales sont insuffisantes', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(exact)).mockResolvedValueOnce(response({ facets: [] })).mockResolvedValueOnce(response(enough));
    vi.stubGlobal('fetch', fetcher);
    expect((await loadSeasonality('Parus major', { lat: 48.8, lng: 2.3, country: 'FR' }))?.scope).toBe('country');
    const url = new URL(fetcher.mock.calls[2][0]);
    expect(url.searchParams.get('country')).toBe('FR');
    expect(url.searchParams.has('geometry')).toBe(false);
  });
  it('sans position utilise uniquement le pays et masque sans données', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(exact)).mockResolvedValueOnce(response({ facets: [] }));
    vi.stubGlobal('fetch', fetcher);
    expect(await loadSeasonality('Parus major', { country: 'FR' })).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(new URL(fetcher.mock.calls[1][0]).searchParams.get('country')).toBe('FR');
  });
  it('ne tente jamais le monde si ni position ni pays ne sont connus', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    expect(await loadSeasonality('Parus major', {})).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('sans pays connu et sans données locales ne tente pas le monde', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(exact)).mockResolvedValueOnce(response({ facets: [] }));
    vi.stubGlobal('fetch', fetcher);
    expect(await loadSeasonality('Parus major', { lat: 48.8, lng: 2.3 })).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('ne confond pas un genre, une approximation ou un végétal avec l’espèce', async () => {
    for (const taxon of [{ ...exact, rank: 'GENUS' }, { ...exact, matchType: 'FUZZY' }, { ...exact, kingdom: 'Plantae' }]) expect(exactAnimalKey(taxon)).toBeNull();
    const fetcher = vi.fn().mockResolvedValue(response({ ...exact, matchType: 'FUZZY' })); vi.stubGlobal('fetch', fetcher);
    expect(await loadSeasonality('Parus major', { country: 'FR' })).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('n’affiche pas des données trop rares ou limitées à une seule année', () => {
    expect(seasonalMonths([])).toBeNull();
    expect(seasonalMonths([enough.facets[0], { field: 'YEAR', counts: [{ name: '2024', count: 140 }] }])).toBeNull();
    expect(seasonalMonths([{ field: 'MONTH', counts: [{ name: '1', count: 4 }] }, enough.facets[1]])).toBeNull();
    expect(seasonalMonths(enough.facets)?.months).toEqual([120, 0, 0, 0, 0, 0, 20, 0, 0, 0, 0, 0]);
  });
  it('ignore les mois invalides au lieu d’inventer une saison', () => {
    expect(seasonalMonths([{ field: 'MONTH', counts: [{ name: '13', count: 1000 }] }, enough.facets[1]])).toBeNull();
  });
  it('n’appelle pas le GPS lorsque la permission n’est pas accordée', async () => {
    const gps = vi.fn();
    vi.stubGlobal('navigator', { languages: ['fr-FR'], geolocation: { getCurrentPosition: gps }, permissions: { query: vi.fn().mockResolvedValue({ state: 'denied' }) } });
    expect(await seasonPlace()).toEqual({ country: 'FR' });
    expect(gps).not.toHaveBeenCalled();
  });
  it('ne déduit pas un pays d’une langue seule', () => {
    expect(deviceCountry(['fr'])).toBeUndefined();
    expect(deviceCountry(['en-GB'])).toBe('GB');
  });
  it('ne produit pas de zone invalide aux limites géographiques', () => {
    expect(localGeometry(90, 2)).toBeNull();
    expect(localGeometry(NaN, 2)).toBeNull();
    expect(localGeometry(48, 180)).toContain('180');
  });
  it('la courbe passe par les douze observations sans dépassement des valeurs', () => {
    const curve = seasonalCurve([100, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(curve.points).toHaveLength(12);
    expect(curve.points[0].y).toBe(32);
    expect(curve.points[1].y).toBe(140);
    expect(curve.path).toContain('40 140');
    expect(curve.points.every(p => p.y >= 32 && p.y <= 140)).toBe(true);
  });
});
