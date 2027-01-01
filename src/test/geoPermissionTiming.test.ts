import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ enabled: true, check: vi.fn(), request: vi.fn(), position: vi.fn() }));
vi.mock('@/lib/platform', () => ({ get IS_NATIVE_APP() { return native.enabled; } }));
vi.mock('@capacitor/geolocation', () => ({ Geolocation: { checkPermissions: native.check, requestPermissions: native.request, getCurrentPosition: native.position } }));
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); native.enabled = true; native.position.mockResolvedValue({ coords: { latitude: 48, longitude: 2 } }); });
afterEach(() => { vi.unstubAllGlobals(); });
describe('Localisation sur action uniquement', () => {
  it('never requests native permission during a silent capture or map opening', async () => {
    native.check.mockResolvedValue({ location: 'prompt', coarseLocation: 'prompt' });
    const { getCurrentPosition } = await import('@/lib/geo');
    await getCurrentPosition(vi.fn(), vi.fn(), { requestPermission: false });
    expect(native.request).not.toHaveBeenCalled(); expect(native.position).not.toHaveBeenCalled();
  });
  it('retains GPS quality for an already authorized silent capture', async () => {
    native.check.mockResolvedValue({ location: 'granted' });
    const { getCurrentPosition } = await import('@/lib/geo'); const success = vi.fn();
    await getCurrentPosition(success, vi.fn(), { requestPermission: false, enableHighAccuracy: true });
    expect(native.position).toHaveBeenCalledWith({ enableHighAccuracy: true, timeout: 10000 });
    expect(success).toHaveBeenCalled(); expect(native.request).not.toHaveBeenCalled();
  });
  it('requests on explicit action, then prevents a push request immediately afterwards', async () => {
    native.check.mockResolvedValue({ location: 'prompt' }); native.request.mockResolvedValue({ location: 'granted' });
    const { getCurrentPosition } = await import('@/lib/geo');
    await getCurrentPosition(vi.fn());
    expect(native.request).toHaveBeenCalledOnce();
    const p = await import('@/lib/permissionTiming'); expect(p.beginPermissionRequest()).toBe(false);
  });
  it('never triggers the browser GPS prompt during silent reads, even without Permissions API', async () => {
    native.enabled = false; const gps = vi.fn();
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: gps } });
    const { getCurrentPosition } = await import('@/lib/geo');
    await getCurrentPosition(vi.fn(), vi.fn(), { requestPermission: false });
    expect(gps).not.toHaveBeenCalled();
  });
});