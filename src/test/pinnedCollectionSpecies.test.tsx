import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi } from 'vitest';
import { PinnedCollectionsCarousel } from '@/components/PinnedCollectionsCarousel';
import type { AnimalCard } from '@/data/mockData';

vi.mock('react-i18next', async (importOriginal) => ({ ...await importOriginal<typeof import('react-i18next')>(), useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }) }));
vi.mock('@/hooks/useSpeciesLocale', () => ({ useSpeciesName: () => ({ speciesName: (name: string) => name }) }));
vi.mock('@/hooks/usePhotoContest', () => ({ useContestWinnerCaptures: () => ({ data: new Set() }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const data = table === 'pinned_profile_collections' ? [{ collection_key: 'theme:lion', pinned_at: '2026-12-27' }]
    : table === 'themed_collections' ? [{ id: 'lion', title: 'Rois de la Savane', species_names: ['Lion'], rule_categories: [], rule_rarities: [], rule_keywords: [], published: true }]
    : table === 'animals' ? [{ name: 'Lion', scientific_name: 'Panthera leo', rarity: 'common', category: 'Mammifères' }] : [];
  const query: any = { then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) };
  ['select', 'eq', 'like', 'order', 'in'].forEach((method) => { query[method] = () => query; });
  return query;
} } }));

const card = (name: string, scientificName: string, discoveredAt: string): AnimalCard => ({
  id: name, name, scientificName, discoveredAt, image: 'photo.jpg', category: 'Mammifères',
  rarity: 'common', description: '', habitat: '', diet: '', conservation: '', funFact: '', location: '',
});
describe('pinned collection species', () => {
  it('opens the latest real capture for the Lion slot, including an African lion', async () => {
    const latest = card("Lion d'Afrique", 'Panthera leo leo', '2026-12-27');
    const onSelectCard = vi.fn();
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PinnedCollectionsCarousel userId="owner" captures={[card('Lion', 'Panthera leo', '2026-12-25'), latest]} onSelectCard={onSelectCard} />
    </QueryClientProvider>);
    await waitFor(() => expect(screen.getByText('Rois de la Savane')).toBeVisible());
    fireEvent.click(screen.getByText('Rois de la Savane'));
    await waitFor(() => expect(screen.getByText("Lion d'Afrique")).toBeVisible());
    fireEvent.click(screen.getByRole('button', { name: 'bestiary.customCollections.storyViewCard' }));
    expect(onSelectCard).toHaveBeenCalledWith(latest);
  });
});
