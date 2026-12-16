import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import RevealStage from '@/components/capture/RevealStage';
import type { AnimalResult } from '@/types/capture';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/hooks/useSpeciesLocale', () => ({ useSpeciesName: () => ({ speciesName: (name: string) => name }) }));

const animal: AnimalResult = {
  animal_name: 'Pigeon biset', scientific_name: 'Columba livia', category: 'Oiseaux',
  rarity: 'common', description: '', habitat: '', diet: '', conservation: '',
  fun_fact: 'Les pigeons nourrissent leurs petits avec du lait de jabot.',
};
const props = { rarity: animal.rarity, animal, photo: null, onSkip: vi.fn() };

describe('Anecdote au retournement de la carte', () => {
  it('attend le retournement puis présente le fait de cette découverte', () => {
    const { rerender } = render(<RevealStage {...props} phase="charging" />);
    expect(screen.queryByText(animal.fun_fact)).toBeNull();
    rerender(<RevealStage {...props} phase="burst" />);
    expect(screen.getByText(animal.fun_fact)).toBeInTheDocument();
  });

  it('utilise le contenu localisé fourni par la page', () => {
    render(<RevealStage {...props} phase="burst" funFact="Pigeons feed their chicks crop milk." />);
    expect(screen.getByText('Pigeons feed their chicks crop milk.')).toBeInTheDocument();
    expect(screen.queryByText(animal.fun_fact)).toBeNull();
  });

  it('ne crée aucune anecdote pour un contenu absent', () => {
    render(<RevealStage {...props} animal={{ ...animal, fun_fact: '  ' }} phase="burst" />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});