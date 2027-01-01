import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ permission: vi.fn(), subscribe: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/nativePushNotifications', () => ({ nativePushPermission: native.permission, subscribeNativePush: native.subscribe, unsubscribeNativePush: vi.fn(), hasNativePushSubscription: vi.fn() }));
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); native.permission.mockResolvedValue('prompt'); native.subscribe.mockResolvedValue(true); });
afterEach(() => { vi.restoreAllMocks(); });
describe('Shared push registration timing, including Settings', () => {
  it('does not open push after a recent location permission', async () => {
    const p = await import('@/lib/permissionTiming'); p.beginPermissionRequest(); p.endPermissionRequest();
    const { subscribeToPush } = await import('@/lib/pushNotifications');
    expect(await subscribeToPush()).toBe(false); expect(native.subscribe).not.toHaveBeenCalled();
  });
  it('blocks GPS for one minute after a push request completes', async () => {
    const { subscribeToPush } = await import('@/lib/pushNotifications');
    expect(await subscribeToPush()).toBe(true);
    const p = await import('@/lib/permissionTiming'); expect(p.beginPermissionRequest()).toBe(false);
  });
  it('does not block an already authorized device registration after a location request', async () => {
    native.permission.mockResolvedValue('granted');
    const p = await import('@/lib/permissionTiming'); p.beginPermissionRequest(); p.endPermissionRequest();
    const { subscribeToPush } = await import('@/lib/pushNotifications');
    expect(await subscribeToPush()).toBe(true); expect(native.subscribe).toHaveBeenCalledOnce();
  });
});