import { afterEach, describe, expect, it } from 'vitest';
import { beginShelveHandoff, dismissShelveHandoff, peekShelveHandoff } from './shelveHandoff';

afterEach(() => {
  dismissShelveHandoff(false);
  document.body.innerHTML = '';
});

describe('Relais continu de la révélation', () => {
  it('échange les révélations sans superposer leurs voiles et conserve la position exacte de la carte', async () => {
    const source = document.createElement('div');
    source.className = 'reveal-stage';
    source.innerHTML = '<div class="rv-backdrop"></div><div class="rv-content"><div class="rv-card-slot"><div class="rv-card rv-card-front"><button class="rv-card-crop">Recadrer</button></div></div></div>';
    const card = source.querySelector<HTMLElement>('.rv-card-front')!;
    card.getBoundingClientRect = () => ({ x: 105.5, y: 182.25, left: 105.5, top: 182.25, width: 182, height: 242, right: 287.5, bottom: 424.25, toJSON: () => ({}) });
    document.body.append(source);

    expect(await beginShelveHandoff()).toBe(true);
    const handoff = peekShelveHandoff()!;
    expect(source.style.visibility).toBe('hidden');
    expect(handoff.root.style.visibility).toBe('');
    expect(handoff.card.style.position).toBe('fixed');
    expect(handoff.card.style.left).toBe('105.5px');
    expect(handoff.card.style.top).toBe('182.25px');
    expect(handoff.card.style.width).toBe('182px');
    expect(handoff.card.style.height).toBe('242px');
    expect(handoff.card.querySelector('.rv-card-crop')).not.toBeNull();

    dismissShelveHandoff(false);
    expect(source.style.visibility).toBe('');
    expect(peekShelveHandoff()).toBeNull();
  });
});