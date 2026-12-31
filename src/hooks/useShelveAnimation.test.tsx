import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isShelveBusy, peekPendingShelve, setPendingShelve } from '@/lib/shelveAnimation';
import { useShelveAnimation } from './useShelveAnimation';

vi.mock('@/lib/haptics', () => ({ hapticDiscovery: vi.fn() }));

describe('Placement de la carte rangée', () => {
  it('libère la révélation et le relais si on quitte Mon Faunex avant le vol', async () => {
    const source = document.createElement('div');
    source.className = 'reveal-stage';
    source.innerHTML = '<div class="rv-card-front"></div>';
    document.body.appendChild(source);
    const { beginShelveHandoff, peekShelveHandoff } = await import('@/lib/shelveHandoff');
    await beginShelveHandoff();
    setPendingShelve({ animalName: 'Renard roux', category: 'Mammifères', rarity: 'common', imageUrl: '' });
    const Stage = () => { useShelveAnimation({ loading: true, resolveSlot: () => null }); return null; };
    const view = render(<Stage />);
    expect(isShelveBusy()).toBe(true);
    view.unmount();
    expect(peekShelveHandoff()).toBeNull();
    expect(peekPendingShelve()).toBeNull();
    expect(isShelveBusy()).toBe(false);
    expect(source.style.visibility).toBe('');
    source.remove();
  });

  it('démarre même si le décodage de la photo chargée ne se termine jamais', async () => {
    class SlowImage {
      onload: (() => void) | null = null;
      onerror = null;
      complete = false;
      decode = () => new Promise<void>(() => {});
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    }
    vi.stubGlobal('Image', SlowImage);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 0));
    const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation);
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => ({ left: 100, top: 150, width: 160, height: 200, right: 260, bottom: 350, x: 100, y: 150, toJSON: () => ({}) });
    document.body.append(slot);
    setPendingShelve({ animalName: 'Renard roux', category: 'Mammifères', rarity: 'common', imageUrl: 'slow.jpg' });
    const resolveSlot = () => slot;
    const Stage = () => {
      const { flight, cardRef } = useShelveAnimation({ loading: false, resolveSlot });
      return flight ? <div ref={cardRef} /> : null;
    };
    const view = render(<Stage />);
    await waitFor(() => expect(animate).toHaveBeenCalledWith(expect.any(Array), expect.objectContaining({ duration: 480 })), { timeout: 2000 });
    await waitFor(() => expect(slot.style.visibility).toBe(''));
    view.unmount();
    slot.remove();
  });
  beforeEach(() => { sessionStorage.clear(); });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('attend la grille puis démarre une seule fois quand elle est prête', async () => {
    setPendingShelve({ animalName: 'Renard roux', scientificName: 'Vulpes vulpes', category: 'Mammifère', rarity: 'common', imageUrl: '', xpGained: 0 });
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => ({ left: 100, top: 150, width: 160, height: 200, right: 260, bottom: 350, x: 100, y: 150, toJSON: () => ({}) });
    document.body.appendChild(slot);
    const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation);
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 0));
    const resolveSlot = vi.fn(() => slot);
    const Stage = ({ ready }: { ready: boolean }) => {
      const { flight, cardRef } = useShelveAnimation({ loading: false, ready, resolveSlot });
      return flight ? <div ref={cardRef} /> : null;
    };
    const view = render(<Stage ready={false} />);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 100)); });
    expect(resolveSlot).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('faunex:pending-shelve')).not.toBeNull();
    view.rerender(<Stage ready />);
    await waitFor(() => expect(animate).toHaveBeenCalledWith(
      expect.any(Array), expect.objectContaining({ duration: 480 }),
    ));
    await waitFor(() => expect(slot.style.visibility).toBe(''));
    expect(sessionStorage.getItem('faunex:pending-shelve')).toBeNull();
    expect(animate.mock.calls.filter(call => (call as unknown[])[1] && ((call as unknown[])[1] as KeyframeAnimationOptions).duration === 480)).toHaveLength(1);
    view.unmount();
    slot.remove();
  });

  it('garde la case masquée pendant le vol et la réaffiche à l’atterrissage avant de retirer la volante', async () => {
    setPendingShelve({ animalName: 'Renard roux', scientificName: 'Vulpes vulpes', category: 'Mammifère', rarity: 'common', imageUrl: '', xpGained: 50 });
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => ({ left: 100, top: 150, width: 160, height: 200, right: 260, bottom: 350, x: 100, y: 150, toJSON: () => ({}) });
    document.body.appendChild(slot);

    let completeFlight: (() => void) | undefined;
    const flyFinished = new Promise<void>((resolve) => { completeFlight = resolve; });
    const animate = vi.fn(function (this: Element, _frames: Keyframe[], options: KeyframeAnimationOptions) {
      const isFlight = this.classList.contains('shelve-flying-card') && options.duration === 480;
      return { finished: isFlight ? flyFinished : Promise.resolve(), cancel: vi.fn() } as unknown as Animation;
    });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 0));
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });

    const resolveSlot = vi.fn(() => slot);
    const Stage = () => {
      const { pendingShelve, flight, xpReward, cardRef, labelRef } = useShelveAnimation({ loading: false, resolveSlot });
      return <>
        {pendingShelve && flight && <div ref={cardRef} className="shelve-flying-card"><div ref={labelRef} /></div>}
        {xpReward && <div className="shelve-xp-reward">+{xpReward.amount}</div>}
      </>;
    };
    const view = render(<Stage />);
    await waitFor(() => expect(document.querySelector('.shelve-flying-card')).toBeInTheDocument());
    expect(slot.style.visibility).toBe('hidden');
    expect(slot.classList.contains('shelve-slot-flash')).toBe(false);
    expect(animate).toHaveBeenCalled();
    expect(completeFlight).toBeDefined();
    await act(async () => { completeFlight?.(); await flyFinished; });
    await waitFor(() => expect(slot.style.visibility).toBe(''));
    expect(slot).toHaveClass('shelve-slot-flash');
    expect(animate).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: 90 }),
    );
    await waitFor(() => expect(document.querySelector('.shelve-flying-card')).not.toBeInTheDocument());
    // Le compteur d'XP survit à la carte volante, puis se retire à la fin de son animation.
    expect(document.querySelector('.shelve-xp-reward')).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('.shelve-xp-reward')).not.toBeInTheDocument(), { timeout: 4000 });
    view.unmount();
    slot.remove();
  });

  it('fait partir la carte révélée elle-même, sans carte de remplacement', async () => {
    const stage = document.createElement('div');
    stage.className = 'reveal-stage';
    stage.innerHTML = '<div class="rv-backdrop"></div><div class="rv-content"><div class="rv-card-slot"><div class="rv-card rv-card-front"><div class="rv-card-front-inner"></div></div></div><div class="rv-texts"></div></div><div class="rv-actions"></div>';
    document.body.appendChild(stage);
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => ({ left: 10, top: 300, width: 176, height: 235, right: 186, bottom: 535, x: 10, y: 300, toJSON: () => ({}) });
    slot.dataset.shelveSlot = 'renard roux';
    slot.innerHTML = '<span>Renard roux</span><span>★</span>';
    document.body.appendChild(slot);
    const animated: Element[] = [];
    const animate = vi.fn(function (this: Element, _frames: Keyframe[], _options: KeyframeAnimationOptions) {
      animated.push(this);
      return { finished: Promise.resolve(), cancel: vi.fn() } as unknown as Animation;
    });
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', { configurable: true, value: () => ({ left: 104, top: 200, width: 184, height: 244, right: 288, bottom: 444, x: 104, y: 200, toJSON: () => ({}) }) });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 0));
    setPendingShelve({ animalName: 'Renard roux', scientificName: 'Vulpes vulpes', category: 'Mammifère', rarity: 'common', imageUrl: '', xpGained: 50 });
    const { beginShelveHandoff } = await import('@/lib/shelveHandoff');
    expect(await beginShelveHandoff()).toBe(true);
    stage.remove();
    const frozen = document.querySelector<HTMLElement>('.shelve-handoff');
    const frozenCard = frozen?.querySelector('.rv-card-front');
    expect(frozenCard).toBeTruthy();

    const Stage = () => {
      const { flight, cardRef } = useShelveAnimation({ loading: false, resolveSlot: () => slot });
      return flight && !flight.handoff ? <div ref={cardRef} className="shelve-flying-card" /> : null;
    };
    const view = render(<Stage />);
    await waitFor(() => expect(animated).toContain(frozenCard));
    expect(document.querySelector('.shelve-flying-card')).not.toBeInTheDocument();
    const landing = animated.find(el => el.classList.contains('shelve-landing-card'));
    expect(landing).toBeTruthy();
    expect(landing?.textContent).toBe(slot.textContent);
    expect(landing?.hasAttribute('data-shelve-slot')).toBe(false);
    // La révélation reste opaque jusqu'à ce que la case soit entièrement visible.
    expect(animate).toHaveBeenCalledWith([
      { opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 },
    ], expect.objectContaining({ duration: 640 }));
    // Une seule courbe à deux extrémités, sans petit bond intermédiaire.
    expect(animate).toHaveBeenCalledWith([
      { transform: 'translate3d(0px, 0px, 0) scale(1, 1) rotate(0deg)' },
      expect.objectContaining({ transform: expect.stringContaining('scale(') }),
    ], expect.objectContaining({ duration: 640, easing: 'cubic-bezier(0.22, 0.7, 0.18, 1)' }));
    expect(animate.mock.calls.flatMap(call => call[0])).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ padding: expect.anything() }),
    ]));
    await waitFor(() => expect(document.querySelector('.shelve-handoff')).not.toBeInTheDocument());
    expect(slot.style.visibility).toBe('');
    view.unmount();
    slot.remove();
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).getBoundingClientRect;
  });
});
