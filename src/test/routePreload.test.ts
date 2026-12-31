import { afterEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ imports: 0, mapImports: 0 }));
vi.mock('@/pages/ExplorersPage', () => { mocks.imports++; return { default: () => null }; });
vi.mock('@/pages/MapPage', () => { mocks.mapImports++; return { default: () => null }; });
import { loadTab, loadMapPage, prefetchRoute } from '@/lib/routePreload';

describe('Navigation preloading', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('shares intent preloading and navigation with a single page import', async () => {
    prefetchRoute('/explorers');
    const first = loadTab('/explorers');
    expect(loadTab('/explorers')).toBe(first);
    await first;
    expect(mocks.imports).toBe(1);
  });
  it('does not preload Terrain on data-saving connections', () => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } });
    prefetchRoute('/home?tab=map');
    expect(mocks.mapImports).toBe(0);
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
  });
  it('preloads Terrain on intent and shares its import with navigation', async () => {
    prefetchRoute('/home?tab=map');
    const first = loadMapPage();
    expect(loadMapPage()).toBe(first);
    await first;
    expect(mocks.mapImports).toBe(1);
  });
});