import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCaptureSave } from '@/hooks/useCaptureSave';

const mocks = vi.hoisted(() => ({ insert: vi.fn(), upload: vi.fn() }));
vi.mock('@/lib/dataset', () => ({ logDatasetEvent: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }) },
  rpc: async () => ({ data: { default_share_captures: true } }),
  from: () => ({ insert: mocks.insert }),
  storage: { from: () => ({ upload: mocks.upload, getPublicUrl: () => ({ data: { publicUrl: 'photo.jpg' } }) }) },
  functions: { invoke: async () => ({ data: {} }) },
} }));

describe('new manual observations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.upload.mockResolvedValue({ error: null });
    mocks.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: 'capture' }, error: null }) }) });
  });
  it.each(['wild', 'captive'] as const)('persists %s with no required location', async observationContext => {
    const { result } = renderHook(() => useCaptureSave({ userId: 'owner', photo: 'data:image/jpeg;base64,AA==', geo: { name: null, coords: null } }));
    await act(async () => {
      expect(await result.current.submitManualEntry({ name: 'Rhinocéros blanc', species: 'Ceratotherium simum', description: 'Animal vivant', observationContext })).toBe(true);
    });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ observation_context: observationContext, location: null, latitude: null, longitude: null, status: 'pending_review' }));
  });
});