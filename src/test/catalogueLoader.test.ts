import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ from: vi.fn(), pages: [] as number[], fail: -1 }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mock.from } }));

beforeEach(() => {
  vi.resetModules(); localStorage.clear(); mock.pages = []; mock.fail = -1;
  mock.from.mockImplementation(() => {
    let isCount = false, index = 0;
    const chain: any = {};
    chain.select = (_: string, opts: any) => { isCount = !!opts?.head; return chain; };
    chain.order = () => chain;
    chain.range = (start: number) => { index = start / 1000; return chain; };
    chain.then = (resolve: any, reject: any) => Promise.resolve().then(() => {
      if (isCount) return { count: 2001, error: null };
      mock.pages.push(index);
      if (mock.fail === index) return { data: null, error: new Error('offline') };
      return { data: Array.from({ length: index === 2 ? 1 : 1000 }, (_, n) => ({ name: `Species ${index * 1000 + n}`, scientific_name: 'Test species', rarity: 'common', category: 'Oiseaux', species_number: index * 1000 + n + 1 })), error: null };
    }).then(resolve, reject);
    return chain;
  });
});

describe('shared catalogue loading', () => {
  it('shares a cold load and renders the first page before the complete catalogue', async () => {
    const { loadCatalogue } = await import('@/lib/catalogueLoader');
    const a = loadCatalogue(); const b = loadCatalogue();
    expect(a).toBe(b);
    expect(await a.first).toHaveLength(1000);
    expect(await a.complete).toHaveLength(2001);
    expect(mock.pages.sort()).toEqual([0, 1, 2]);
    const { readCatalogueCache } = await import('@/lib/bestiaryCache');
    expect(readCatalogueCache()?.entries).toHaveLength(2001);
    await loadCatalogue().complete;
    expect(mock.pages).toHaveLength(3);
  });
  it('revalidates an unchanged stale catalogue without downloading its pages again', async () => {
    const { writeCatalogueCache, readCatalogueCache } = await import('@/lib/bestiaryCache');
    writeCatalogueCache([{ name: 'Lion', scientific_name: 'Panthera leo', rarity: 'rare', category: 'Mammifères' }], 2001);
    const key = 'faunex.catalogue.v33';
    const old = JSON.parse(localStorage.getItem(key)!); old.t = 0; localStorage.setItem(key, JSON.stringify(old));
    const { loadCatalogue } = await import('@/lib/catalogueLoader');
    expect((await loadCatalogue().complete)[0].name).toBe('Lion');
    expect(mock.pages).toEqual([]);
    expect(readCatalogueCache()?.fresh).toBe(true);
  });
  it('never caches a partial download and allows retry after failure', async () => {
    const { loadCatalogue } = await import('@/lib/catalogueLoader');
    mock.fail = 1;
    await expect(loadCatalogue().complete).rejects.toThrow('offline');
    const { readCatalogueCache } = await import('@/lib/bestiaryCache');
    expect(readCatalogueCache()).toBeNull();
    mock.fail = -1;
    expect(await loadCatalogue().complete).toHaveLength(2001);
  });
  it('retains a previous complete catalogue when refresh fails', async () => {
    const { writeCatalogueCache, readCatalogueCache } = await import('@/lib/bestiaryCache');
    writeCatalogueCache([{ name: 'Lion', scientific_name: 'Panthera leo', rarity: 'rare', category: 'Mammifères' }], 1);
    const key = 'faunex.catalogue.v33';
    const old = JSON.parse(localStorage.getItem(key)!); old.t = 0; localStorage.setItem(key, JSON.stringify(old));
    const { loadCatalogue } = await import('@/lib/catalogueLoader');
    mock.fail = 1;
    const load = loadCatalogue();
    expect((await load.first)[0].name).toBe('Lion');
    await expect(load.complete).rejects.toThrow();
    expect(readCatalogueCache()?.entries[0].name).toBe('Lion');
  });
});
