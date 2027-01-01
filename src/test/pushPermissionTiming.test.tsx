import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PushPermissionPrompt } from '@/components/PushPermissionPrompt';
import { beginPermissionRequest, endPermissionRequest, markPermissionOpportunity, resetPermissionOpportunity } from '@/lib/permissionTiming';
const mocks = vi.hoisted(() => ({ permission: vi.fn(), subscribe: vi.fn(), error: vi.fn(), busy: false }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { user: { id: 'owner' } } }) }));
vi.mock('@/lib/pushNotifications', () => ({ isPushSupported: () => true, getPushPermission: mocks.permission, subscribeToPush: mocks.subscribe }));
vi.mock('@/lib/shelveAnimation', () => ({ isShelveBusy: () => mocks.busy }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: mocks.error } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
let time = 1_000_000;
beforeEach(() => {
  vi.useFakeTimers(); time += 200_000; vi.setSystemTime(time); resetPermissionOpportunity(); localStorage.clear();
  vi.clearAllMocks(); mocks.busy = false; mocks.permission.mockResolvedValue('prompt'); mocks.subscribe.mockResolvedValue(false);
});
afterEach(() => { cleanup(); vi.useRealTimers(); document.querySelector('#test-dialog')?.remove(); });
async function tick(ms: number) { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); }
function show(path = '/home') { render(<MemoryRouter initialEntries={[path]}><PushPermissionPrompt /></MemoryRouter>); }
describe('Push after a positive action', () => {
  it('does not offer notifications at cold startup', async () => {
    show(); await tick(10_000); expect(screen.queryByText('map.pushPrompt.title')).toBeNull();
  });
  it('waits for shelving and dialogs to finish before showing the invite', async () => {
    show(); mocks.busy = true; act(markPermissionOpportunity); await tick(2000);
    expect(screen.queryByText('map.pushPrompt.title')).toBeNull();
    mocks.busy = false; const dialog = document.createElement('div'); dialog.id = 'test-dialog'; dialog.setAttribute('role', 'dialog'); document.body.append(dialog);
    await tick(2000); expect(screen.queryByText('map.pushPrompt.title')).toBeNull();
    dialog.remove(); await tick(2000); expect(screen.getByText('map.pushPrompt.title')).toBeTruthy();
  });
  it('does not interrupt the camera even after an eligible action', async () => {
    show('/capture'); act(markPermissionOpportunity); await tick(5000);
    expect(screen.queryByText('map.pushPrompt.title')).toBeNull();
  });
  it('defers the invite until one minute after GPS permission', async () => {
    show(); act(() => { beginPermissionRequest(); endPermissionRequest(); markPermissionOpportunity(); });
    await tick(59_000); expect(screen.queryByText('map.pushPrompt.title')).toBeNull();
    await tick(3000); expect(screen.getByText('map.pushPrompt.title')).toBeTruthy();
  });
  it('dismisses a system refusal without an error toast or repeated invitation', async () => {
    show(); act(markPermissionOpportunity); await tick(2000);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'map.pushPrompt.enable' })); });
    expect(mocks.subscribe).toHaveBeenCalledOnce(); expect(mocks.error).not.toHaveBeenCalled();
    act(markPermissionOpportunity); await tick(65_000); expect(screen.queryByText('map.pushPrompt.title')).toBeNull();
  });
});