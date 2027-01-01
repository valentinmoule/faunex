import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), selects: [] as string[], releaseFinders: (() => {}) as () => void }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
import { useBestiaryData } from '@/hooks/useBestiaryData';
import { writeCatalogueCache } from '@/lib/bestiaryCache';

describe('Mon Faunex opens without waiting for secondary data', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  beforeEach(() => {
    localStorage.clear();
    mocks.selects = [];
    writeCatalogueCache([
      { name: 'Lion', scientific_name: 'Panthera leo', rarity: 'rare', category: 'Mammifères', species_number: 12 },
      { name: 'Tigre', scientific_name: 'Panthera tigris', rarity: 'rare', category: 'Mammifères', species_number: 13 },
    ], 2);
    mocks.from.mockImplementation((table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['eq', 'order', 'range', 'in', 'maybeSingle']) chain[method] = () => chain;
      chain.select = (columns: string) => { if (table === 'captures') mocks.selects.push(columns); return chain; };
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve({
        data: table === 'captures' ? [{ id: 'c1', animal_name: 'Lion', scientific_name: 'Panthera leo', image_url: '/lion.webp', rarity: 'rare', category: 'Mammifères', description: 'Grand félin', created_at: '2026-12-01T10:00:00Z', is_shiny: true }] : [],
        count: 0, error: null,
      }).then(resolve);
      return chain;
    });
    // Les compteurs de découvreurs ne répondent pas tant que le test ne les libère pas.
    mocks.rpc.mockImplementation(() => {
      const chain: Record<string, unknown> = {};
      for (const method of ['order', 'range']) chain[method] = () => chain;
      chain.then = (resolve: (value: unknown) => unknown) => new Promise<void>((release) => { mocks.releaseFinders = release; })
        .then(() => resolve({ data: [{ animal_key: 'lion', finders: 7 }], error: null }));
      return chain;
    });
  });

  it('shows the captures while discoverer counts are still loading, then fills them in', async () => {
    const hook = renderHook(() => useBestiaryData('alice'), { wrapper });
    await waitFor(() => expect(hook.result.current.capturesLoaded).toBe(true));
    expect(hook.result.current.loading).toBe(false);
    const lion = () => hook.result.current.animals.find((a) => a.name === 'Lion');
    expect(lion()?.captured).toBe(true);
    expect(lion()?.finders).toBe(0);
    expect(hook.result.current.myCaptures[0]).toMatchObject({ name: 'Lion', description: 'Grand félin', isShiny: true, speciesNumber: 12 });

    await act(async () => { mocks.releaseFinders(); });
    await waitFor(() => expect(lion()?.finders).toBe(7));
    expect(lion()?.captured).toBe(true);
    hook.unmount();
  });

  it('asks only for the columns the grid and the species sheet display', async () => {
    const hook = renderHook(() => useBestiaryData('alice'), { wrapper });
    await waitFor(() => expect(hook.result.current.capturesLoaded).toBe(true));
    expect(mocks.selects[0]).not.toBe('*');
    for (const column of ['id', 'animal_name', 'image_url', 'rarity', 'description', 'habitat', 'diet', 'conservation', 'fun_fact', 'is_shiny', 'location', 'latitude', 'longitude', 'created_at']) {
      expect(mocks.selects[0].split(', ')).toContain(column);
    }
    hook.unmount();
  });
});
