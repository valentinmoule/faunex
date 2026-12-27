import { describe, it, expect } from 'vitest';
import { isThemeActive, themeMatcher, themeSlots, type ThemedCollection } from '@/lib/themedCollections';

const base: ThemedCollection = {
  id: '1', title: 'T', title_en: null, description: null, cover_url: null,
  species_names: [], rule_categories: [], rule_rarities: [], rule_keywords: [],
  starts_at: null, ends_at: null, published: true, sort_order: 0,
};

describe('themed collections', () => {
  it('includes manually listed species', () => {
    const m = themeMatcher({ ...base, species_names: ['Renard roux'] });
    expect(m({ name: 'Renard roux', category: 'Mammifères', rarity: 'common' })).toBe(true);
    expect(m({ name: 'Blaireau', category: 'Mammifères', rarity: 'common' })).toBe(false);
  });
  it('requires every set rule family', () => {
    const m = themeMatcher({ ...base, rule_categories: ['Oiseaux'], rule_rarities: ['rare'] });
    expect(m({ name: 'Hibou', category: 'Oiseaux (monde)', rarity: 'rare' })).toBe(true);
    expect(m({ name: 'Moineau', category: 'Oiseaux', rarity: 'common' })).toBe(false);
  });
  it('hides drafts and collections outside their dates', () => {
    const now = new Date('2026-10-25T12:00:00Z');
    expect(isThemeActive({ ...base, published: false }, now)).toBe(false);
    expect(isThemeActive({ ...base, ends_at: '2026-10-01T00:00:00Z' }, now)).toBe(false);
    expect(isThemeActive({ ...base, starts_at: '2026-11-01T00:00:00Z' }, now)).toBe(false);
    expect(isThemeActive({ ...base, starts_at: '2026-10-01T00:00:00Z', ends_at: '2026-11-01T00:00:00Z' }, now)).toBe(true);
  });
});

const tile = (name: string, scientific_name: string, captured = false, date = '2026-12-27') => ({
  name, scientific_name, captured, category: 'Mammifères', rarity: 'common',
  captureData: captured ? { discoveredAt: date, id: name } : undefined,
});
const collection = (...species_names: string[]) => ({ ...base, species_names });

describe('biological species collection slots', () => {
  it('an African lion fills the single Lion slot with its real capture', () => {
    const lion = tile('Lion', 'Panthera leo');
    const african = tile("Lion d’Afrique", 'Panthera leo leo', true);
    expect(themeSlots(collection('Lion'), [lion, african])).toEqual([african]);
    expect(themeMatcher(collection('Lion'), [lion])(african)).toBe(true);
  });
  it('a common goldfish fills Poisson rouge without adding a breed slot', () => {
    const common = tile('Poisson rouge commun', 'Carassius auratus', true);
    const rows = [tile('Poisson rouge', 'Carassius auratus'), common, tile('Poisson rouge Oranda', 'Carassius auratus')];
    expect(themeSlots(collection('Poisson rouge'), rows)).toEqual([common]);
  });
  it('several eligible captures still count once and display the latest photo', () => {
    const older = tile('Lion', 'Panthera leo', true, '2026-12-25');
    const latest = tile("Lion d'Afrique", 'Panthera leo leo', true, '2026-12-27');
    expect(themeSlots(collection('Lion'), [older, latest])).toEqual([latest]);
  });
  it('keeps uncaptured reference slots and separate species', () => {
    const lion = tile('Lion', 'Panthera leo');
    const tiger = tile('Tigre', 'Panthera tigris', true);
    expect(themeSlots(collection('Lion'), [lion, tiger])).toEqual([lion]);
  });
  it('never uses pigs to complete Sanglier', () => {
    const wild = tile('Sanglier', 'Sus scrofa');
    const pigs = [tile('Cochon Duroc', 'Sus scrofa', true), tile('Cochon domestique', 'Sus scrofa domesticus', true)];
    expect(themeSlots(collection('Sanglier'), [wild, ...pigs])).toEqual([wild]);
    pigs.forEach((pig) => expect(themeMatcher(collection('Sanglier'), [wild])(pig)).toBe(false));
  });
  it('never uses domestic ducks to complete Canard colvert', () => {
    const wild = tile('Canard colvert', 'Anas platyrhynchos');
    const ducks = [tile('Canard Cayuga', 'Anas platyrhynchos', true), tile('Canard colvert domestique', 'Anas platyrhynchos domesticus', true)];
    expect(themeSlots(collection('Canard colvert'), [wild, ...ducks])).toEqual([wild]);
  });
  it('accepts dog scientific synonyms but not a wolf', () => {
    const dog = tile('Chien domestique', 'Canis familiaris');
    const beagle = tile('Beagle', 'Canis lupus familiaris', true);
    const wolf = tile('Loup gris', 'Canis lupus', true);
    expect(themeSlots(collection('Chien domestique'), [dog, beagle, wolf])).toEqual([beagle]);
  });
  it('accepts domestic rabbit breeds but not a wild rabbit', () => {
    const reference = tile('Lapin domestique', 'Oryctolagus cuniculus');
    const breed = tile('Lapin bélier', 'Oryctolagus cuniculus', true);
    const wild = tile('Lapin de garenne', 'Oryctolagus cuniculus', true);
    expect(themeSlots(collection('Lapin domestique'), [reference, breed, wild])).toEqual([breed]);
  });
  it('does not invent an identity from missing or generic scientific names', () => {
    const rows = [tile('Lion', ''), tile("Lion d’Afrique", '', true), tile('Lion blanc', 'Panthera sp.', true)];
    expect(themeSlots(collection('Lion'), rows)).toEqual([rows[0]]);
  });
  it('preserves category/rareness rules outside explicit slots', () => {
    const c = { ...collection('Lion'), rule_categories: ['Oiseaux'] };
    const lion = tile('Lion', 'Panthera leo');
    const bird = { ...tile('Merle noir', 'Turdus merula', true), category: 'Oiseaux' };
    expect(themeSlots(c, [lion, tile("Lion d’Afrique", 'Panthera leo leo'), bird])).toEqual([lion, bird]);
  });
});
