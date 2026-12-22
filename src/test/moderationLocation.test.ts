import { beforeEach, describe, expect, it, vi } from 'vitest';
import { moderationLocation } from '@/lib/moderationLocation';
import { requestCaptureCorrection } from '@/lib/captureCorrection';
const mocks = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }) },
  from: () => ({ update: mocks.update }), rpc: mocks.rpc,
} }));
describe('moderation observation place', () => {
  const original = { name: 'Paris, France', coords: { lat: 48.85, lng: 2.35 } };
  it('preserves the existing place and coordinates until edited', () => {
    expect(moderationLocation(original, null)).toEqual(original);
    expect(moderationLocation(original, ' Paris, France ')).toEqual(original);
  });
  it('uses the edited place without coordinates for the previous place', () => {
    expect(moderationLocation(original, ' Lyon, France ')).toEqual({ name: 'Lyon, France', coords: null });
  });
  it('allows providing a place when no location existed', () => {
    expect(moderationLocation({ name: null, coords: null }, 'Zoo de Beauval')).toEqual({ name: 'Zoo de Beauval', coords: null });
  });
  it('allows clearing the original place and coordinates', () => {
    expect(moderationLocation(original, '')).toEqual({ name: null, coords: null });
  });
});
describe('existing capture correction location', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.update.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ eq: mocks.eq, select: mocks.select });
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.single.mockResolvedValue({ data: { id: 'photo' }, error: null });
    mocks.rpc.mockResolvedValue({ data: { success: true }, error: null });
  });
  it('saves the selected location for the owner before sending correction', async () => {
    await requestCaptureCorrection('photo', 'Lynx boréal', 'Lynx lynx', 'Observé au zoo', ' Lyon, France ');
    expect(mocks.update).toHaveBeenCalledWith({ location: 'Lyon, France', latitude: null, longitude: null });
    expect(mocks.eq).toHaveBeenCalledWith('id', 'photo');
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(mocks.single.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[0]);
    expect(mocks.rpc).toHaveBeenCalledWith('request_capture_correction', expect.objectContaining({ p_capture: 'photo', p_name: 'Lynx boréal' }));
  });
  it('does not change the stored place when it was not edited', async () => {
    await requestCaptureCorrection('photo', 'Lynx boréal', '', '');
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
  it('does not submit the correction if saving the place fails', async () => {
    mocks.single.mockResolvedValue({ error: new Error('Cannot save location') });
    await expect(requestCaptureCorrection('photo', 'Lynx boréal', '', '', 'Lyon')).rejects.toThrow('Cannot save location');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('saves captive context without clearing unchanged coordinates', async () => {
    await requestCaptureCorrection('photo', 'Rhinocéros blanc', '', '', undefined, 'captive');
    expect(mocks.update).toHaveBeenCalledWith({ observation_context: 'captive' });
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(mocks.single.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[0]);
  });
  it('allows sending a wild observation without a location', async () => {
    await requestCaptureCorrection('photo', 'Renard roux', '', '', '', 'wild');
    expect(mocks.update).toHaveBeenCalledWith({ location: null, latitude: null, longitude: null, observation_context: 'wild' });
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
  it('does not send a correction when context cannot be saved', async () => {
    mocks.single.mockResolvedValue({ error: new Error('Context not saved') });
    await expect(requestCaptureCorrection('photo', 'Rhinocéros blanc', '', '', undefined, 'captive')).rejects.toThrow('Context not saved');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});