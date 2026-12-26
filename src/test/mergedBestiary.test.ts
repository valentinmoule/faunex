import { describe, expect, it } from 'vitest';
import { discoverSortFor, resolveCollectionTab, undiscoveredSpecies } from '@/lib/mergedBestiary';
import { CHIP_ALL, CHIP_FAVORITES } from '@/components/CategoryChipRow';

const animals = [
  { name: 'Renard roux', category: 'Mammifères', captured: true },
  { name: 'Lynx boréal', category: 'Mammifères (monde)', captured: false },
  { name: 'Mésange bleue', category: 'Oiseaux', captured: false },
  { name: 'Merle noir', category: 'Oiseaux', captured: false },
];
const base = { chip: CHIP_ALL, isFavorite: () => false, capturedNames: new Set<string>(), capturesOnly: false };

describe('Bestiaire fusionné', () => {
  it('liste toutes les espèces non capturées après les captures, sans doublon', () => {
    expect(undiscoveredSpecies(animals, base).map((a) => a.name)).toEqual(['Lynx boréal', 'Mésange bleue', 'Merle noir']);
    expect(undiscoveredSpecies(animals, { ...base, capturedNames: new Set(['merle noir']) }).map((a) => a.name)).toEqual(['Lynx boréal', 'Mésange bleue']);
  });
  it('applique la même pastille de catégorie ou de favoris', () => {
    expect(undiscoveredSpecies(animals, { ...base, chip: 'Mammifères' }).map((a) => a.name)).toEqual(['Lynx boréal']);
    expect(undiscoveredSpecies(animals, { ...base, chip: CHIP_FAVORITES, isFavorite: (n) => n === 'Merle noir' }).map((a) => a.name)).toEqual(['Merle noir']);
  });
  it('ne garde que les captures quand un filtre de localisation est actif', () => {
    expect(undiscoveredSpecies(animals, { ...base, capturesOnly: true })).toEqual([]);
  });
  it('trie les espèces à découvrir par numéro quand le tri ne concerne que les captures', () => {
    expect(discoverSortFor('recent')).toBe('number');
    expect(discoverSortFor('custom')).toBe('number');
    expect(discoverSortFor('rarity')).toBe('rarity');
  });
  it("ouvre la vue fusionnée pour l'ancien onglet Bestiaire", () => {
    const tabs = ['mine', 'map', 'collections'] as const;
    expect(resolveCollectionTab('categories', tabs)).toBe('mine');
    expect(resolveCollectionTab(null, tabs)).toBe('mine');
    expect(resolveCollectionTab('collections', tabs)).toBe('collections');
  });
});
