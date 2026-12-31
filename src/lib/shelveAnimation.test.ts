import { afterEach, describe, expect, it, vi } from 'vitest';
import { consumePendingShelve, peekPendingShelve, resolveShelveTarget, setPendingShelve, type PendingShelve } from './shelveAnimation';

const pending: PendingShelve = { animalName: 'Lapin bélier', scientificName: 'Oryctolagus cuniculus', category: 'Mammifères', rarity: 'common', imageUrl: '', ts: Date.now() };
afterEach(() => { consumePendingShelve(); vi.restoreAllMocks(); sessionStorage.clear(); });
const slot = (name: string, sci: string) => {
  const el = document.createElement('div');
  el.dataset.shelveSlot = name;
  el.dataset.shelveSci = sci;
  return el;
};
describe('Relais du rangement', () => {
  it('garde le relais malgré un stockage navigateur indisponible, puis le consomme une seule fois', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
    setPendingShelve(pending);
    expect(peekPendingShelve()?.animalName).toBe('Lapin bélier');
    expect(consumePendingShelve()?.animalName).toBe('Lapin bélier');
    expect(peekPendingShelve()).toBeNull();
  });
  it('range dans la race nommée et jamais dans une voisine partageant son binôme', () => {
    const neighbour = slot('lapin nain', pending.scientificName!);
    const target = slot('lapin bélier', pending.scientificName!);
    expect(resolveShelveTarget([neighbour, target], pending)).toBe(target);
    expect(resolveShelveTarget([neighbour, slot('lapin rex', pending.scientificName!)], pending)).toBeNull();
  });
  it('autorise le repli scientifique uniquement pour une case sans ambiguïté', () => {
    const target = slot('nom de référence', 'Vulpes vulpes');
    expect(resolveShelveTarget([target], { ...pending, scientificName: 'Vulpes vulpes' })).toBe(target);
  });
});