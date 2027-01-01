import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SeasonalityGraph from '@/components/species/SeasonalityGraph';
const mocks = vi.hoisted(() => ({ place: vi.fn(), load: vi.fn() }));
vi.mock('@/lib/speciesSeasonality', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/speciesSeasonality')>(), seasonPlace: mocks.place, loadSeasonality: mocks.load }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'fr' }, t: (key: string) => key }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function show() {
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 render(<QueryClientProvider client={client}><SeasonalityGraph scientificName="Parus major" /></QueryClientProvider>);
 return client;
}
describe('Affichage du graphique saisonnier', () => {
 it('reste complètement absent si les données du pays manquent', async () => {
  mocks.place.mockResolvedValue({ country: 'FR' }); mocks.load.mockResolvedValue(null);
  const client=show();
  await waitFor(() => expect(client.getQueryState(['species-seasonality','Parus major',undefined,undefined,'FR'])?.status).toBe('success'));
  expect(screen.queryByRole('figure')).toBeNull();
  client.clear();
 });
});
