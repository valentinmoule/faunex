import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { publishCaptureImageUpdate, subscribeCaptureImageUpdates, updateCaptureImage } from '@/lib/captureImageUpdates';
import { useBestiaryData } from '@/hooks/useBestiaryData';
import type { AnimalCard } from '@/data/mockData';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ count: 0 }) }) }) }),
} }));
const cacheMocks = vi.hoisted(() => ({ catalogue: vi.fn(() => null as any), pending: vi.fn(() => null as any) }));
vi.mock('@/lib/bestiaryCache', () => ({ readCatalogueCache: cacheMocks.catalogue, writeCatalogueCache: vi.fn(), subscribeCatalogueDeletion: () => () => {} }));
vi.mock('@/lib/shelveAnimation', () => ({ peekPendingShelve: cacheMocks.pending }));

const card = { id: 'capture-1', image: 'original.jpg', name: 'Chat domestique' } as AnimalCard;
const update = { captureId: 'capture-1', userId: 'owner', imageUrl: 'cropped.jpg' };

describe('Capture image updates', () => {
  it('ne remplit que la race exacte dans le catalogue initial pendant le rangement', () => {
    cacheMocks.catalogue.mockReturnValue({ entries: ['Lapin bélier', 'Lapin nain'].map(name => ({ name, scientific_name: 'Oryctolagus cuniculus', rarity: 'common', category: 'Mammifères' })) });
    cacheMocks.pending.mockReturnValue({ animalName: 'Lapin bélier', scientificName: 'Oryctolagus cuniculus', imageUrl: 'new.jpg', ts: Date.now() });
    const hook = renderHook(() => useBestiaryData(undefined, { light: true }), {
      wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children),
    });
    expect(hook.result.current.animals.filter(animal => animal.captured).map(animal => animal.name)).toEqual(['Lapin bélier']);
    hook.unmount();
    cacheMocks.catalogue.mockReturnValue(null);
    cacheMocks.pending.mockReturnValue(null);
  });
  it('replaces only the edited capture photo', () => {
    expect(updateCaptureImage(card, update).image).toBe('cropped.jpg');
    expect(updateCaptureImage({ ...card, subjectBox: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } }, update).subjectBox).toBeUndefined();
    const other = { ...card, id: 'capture-2' };
    expect(updateCaptureImage(other, update)).toBe(other);
  });

  it('notifies mounted views and removes unmounted listeners', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCaptureImageUpdates(listener);
    publishCaptureImageUpdate(update);
    expect(listener).toHaveBeenCalledWith(update);
    unsubscribe();
    publishCaptureImageUpdate(update);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('updates the mounted capture grid immediately after a save event', () => {
    const hook = renderHook(() => useBestiaryData('owner', { light: true }), {
      wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { enabled: false } } }) }, children),
    });
    act(() => hook.result.current.setMyCaptures([card]));
    act(() => publishCaptureImageUpdate(update));
    expect(hook.result.current.myCaptures[0].image).toBe('cropped.jpg');
    hook.unmount();
  });
});