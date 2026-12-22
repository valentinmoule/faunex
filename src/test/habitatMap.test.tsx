import { render, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HabitatMap from '@/components/species/HabitatMap';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function mapFor(taxon: object) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => taxon }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><HabitatMap scientificName="Parus major" /></QueryClientProvider>);
  await waitFor(() => expect(client.getQueryState(['habitat-map-taxon', 'Parus major'])?.status).toBe('success'));
  return view.container;
}

describe('Identité de la carte d’habitat', () => {
  it('utilise uniquement le taxon animal exact de rang espèce', async () => {
    const container = await mapFor({ matchType: 'EXACT', rank: 'SPECIES', kingdom: 'Animalia', usageKey: 9705453 });
    await waitFor(() => expect(container.querySelector('img[src*="taxonKey=9705453"]')).not.toBeNull());
  });
  it('ne remplace pas une espèce par une carte du genre entier', async () => {
    const container = await mapFor({ matchType: 'EXACT', rank: 'GENUS', kingdom: 'Animalia', usageKey: 123 });
    expect(container.querySelector('figure')).toBeNull();
  });
  it('ne cartographie pas une correspondance approximative', async () => {
    const container = await mapFor({ matchType: 'FUZZY', rank: 'SPECIES', kingdom: 'Animalia', usageKey: 123 });
    expect(container.querySelector('figure')).toBeNull();
  });
});