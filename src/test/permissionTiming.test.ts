import { beforeEach, describe, expect, it, vi } from 'vitest';
beforeEach(() => { vi.resetModules(); });
describe('Permission timing', () => {
  it('requires a positive action, then offers only once per session', async () => {
    const p = await import('@/lib/permissionTiming');
    expect(p.hasPermissionOpportunity()).toBe(false);
    p.markPermissionOpportunity();
    expect(p.hasPermissionOpportunity()).toBe(true);
    p.finishPermissionOpportunity(); p.markPermissionOpportunity();
    expect(p.hasPermissionOpportunity()).toBe(false);
    p.resetPermissionOpportunity();
    expect(p.hasPermissionOpportunity()).toBe(false);
  });
  it('blocks concurrent requests and waits a minute after the previous window closes', async () => {
    const p = await import('@/lib/permissionTiming');
    expect(p.beginPermissionRequest(1000)).toBe(true);
    expect(p.beginPermissionRequest(100000)).toBe(false);
    vi.spyOn(Date, 'now').mockReturnValue(2000);
    p.endPermissionRequest();
    expect(p.beginPermissionRequest(61999)).toBe(false);
    expect(p.beginPermissionRequest(62000)).toBe(true);
    p.endPermissionRequest(); vi.restoreAllMocks();
  });
});