import { describe, it, expect } from 'vitest';
import { needsDeepPass, isVagueTaxon, deepPassFollows } from '../../supabase/functions/_shared/visual-identification-policy';

describe('seconde analyse forte', () => {
  it('se lance sous 70 de confiance, quel que soit l’animal', () => {
    expect(needsDeepPass({ animal_name: 'Renard roux', scientific_name: 'Vulpes vulpes', confidence: 65 })).toBe(true);
  });
  it('ne se lance pas sur une espèce précise et sûre', () => {
    expect(needsDeepPass({ animal_name: 'Renard roux', scientific_name: 'Vulpes vulpes', confidence: 90 })).toBe(false);
  });
  it('se lance sur un nom vague (genre ou famille) sous 85', () => {
    expect(isVagueTaxon('Salticidae')).toBe(true);
    expect(needsDeepPass({ animal_name: 'Araignée sauteuse', scientific_name: 'Salticidae', confidence: 80 })).toBe(true);
  });
  it('se lance sur une araignée sous 80', () => {
    expect(needsDeepPass({ animal_name: 'Araignée domestique tropicale', scientific_name: 'Heteropoda venatoria', confidence: 75 })).toBe(true);
  });
});

describe('recadrage envoyé directement au modèle fort', () => {
  const real = { is_real_photo: true };
  it('quand la réponse rapide appelle déjà la seconde analyse', () => {
    expect(deepPassFollows({ ...real, animal_name: 'Araignée sauteuse', scientific_name: 'Salticidae', confidence: 60 }, false)).toBe(true);
  });
  it('pas quand la réponse rapide est une espèce précise et probable : passe économique conservée', () => {
    expect(deepPassFollows({ ...real, animal_name: 'Renard roux', scientific_name: 'Vulpes vulpes', confidence: 75 }, false)).toBe(false);
  });
  it('pas pour une fiche domestique générique cohérente, dont la seconde analyse est sautée', () => {
    expect(deepPassFollows({ ...real, animal_name: 'Chien domestique', scientific_name: 'Canis familiaris', confidence: 60 }, false)).toBe(false);
  });
  it('pas pour le compte de démonstration, qui n’a pas de seconde analyse', () => {
    expect(deepPassFollows({ ...real, animal_name: 'Araignée sauteuse', scientific_name: 'Salticidae', confidence: 60 }, true)).toBe(false);
  });
});
