import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCaptureSave } from '@/hooks/useCaptureSave';
import { isAuthRejection } from '@/lib/captureSession';

const mocks = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), upload: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/dataset', () => ({ logDatasetEvent: vi.fn() }));
vi.mock('@/lib/atlasImpact', () => ({ announceAtlasImpact: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }), refreshSession: mocks.refresh },
  rpc: async () => ({ data: { default_share_captures: true } }),
  from: () => ({ insert: mocks.insert, update: mocks.update }),
  storage: { from: () => ({ upload: mocks.upload, getPublicUrl: () => ({ data: { publicUrl: 'photo.jpg' } }) }) },
  functions: { invoke: async () => ({ data: {} }) },
} }));

const rls = { code: '42501', message: 'new row violates row-level security policy for table "captures"' };
const insertResult = (result: unknown) => ({ select: () => ({ single: async () => result }) });
const updateResult = (result: unknown) => ({ eq: () => ({ select: async () => result }) });
const animal = { animal_name: 'Renard roux', scientific_name: 'Vulpes vulpes', rarity: 'common' } as never;
const hook = () => renderHook(() => useCaptureSave({ userId: 'owner', photo: 'data:image/jpeg;base64,AA==', geo: { name: null, coords: null } }));

describe('capture save when the server rejects the session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.upload.mockResolvedValue({ error: null });
    mocks.refresh.mockResolvedValue({ data: { session: { user: { id: 'owner' } } }, error: null });
  });

  it('renews the session and saves on the second try without uploading the photo twice', async () => {
    mocks.insert.mockReturnValueOnce(insertResult({ data: null, error: rls })).mockReturnValueOnce(insertResult({ data: { id: 'c1' }, error: null }));
    const { result } = hook();
    await act(async () => { expect(await result.current.insertCapture(animal)).toBe('photo.jpg'); });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.insert).toHaveBeenCalledTimes(2);
    expect(mocks.upload).toHaveBeenCalledTimes(1);
  });

  it('reports an expired session when it cannot be renewed', async () => {
    mocks.insert.mockReturnValue(insertResult({ data: null, error: rls }));
    mocks.refresh.mockResolvedValue({ data: { session: null }, error: new Error('refresh failed') });
    const { result } = hook();
    await act(async () => { await expect(result.current.insertCapture(animal)).rejects.toThrow('SESSION_EXPIRED'); });
  });

  it('does not retry a refusal that is about the capture itself', async () => {
    mocks.insert.mockReturnValue(insertResult({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "unique_species_per_user"' } }));
    const { result } = hook();
    await act(async () => { await expect(result.current.insertCapture(animal)).rejects.toMatchObject({ code: '23505' }); });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('treats a photo replacement that changed nothing as a rejected session', async () => {
    mocks.update.mockReturnValueOnce(updateResult({ data: [], error: null })).mockReturnValueOnce(updateResult({ data: [{ id: 'c1' }], error: null }));
    const { result } = hook();
    await act(async () => { expect(await result.current.replaceCapture(animal, 'c1')).toBe('photo.jpg'); });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('recognises storage and token refusals but not daily limits', () => {
    expect(isAuthRejection({ statusCode: '403', message: 'new row violates row-level security policy' })).toBe(true);
    expect(isAuthRejection({ code: 'PGRST301', message: 'JWT expired' })).toBe(true);
    expect(isAuthRejection({ code: '42501', message: 'DAILY_CAPTURE_LIMIT' })).toBe(false);
  });
});
