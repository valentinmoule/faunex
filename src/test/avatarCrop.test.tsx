import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChangeEvent } from 'react';
import { useAvatarCrop } from '@/hooks/useAvatarCrop';

const mocks = vi.hoisted(() => ({
  upload: vi.fn(), update: vi.fn(), eq: vi.fn(), invalidate: vi.fn(), saved: vi.fn(),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock('@/hooks/useHeaderData', () => ({ headerProfileKey: (id: string) => ['header', id] }));
vi.mock('@/lib/imageProcessing', () => ({
  prepareSourceImage: async () => 'normalized-photo', readFileAsDataUrl: async () => 'source-photo',
  dataUrlToBytes: (photo: string) => photo,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  storage: { from: () => ({ upload: mocks.upload, getPublicUrl: () => ({ data: { publicUrl: 'https://example.com/avatar.jpg' } }) }) },
  from: () => ({ update: mocks.update }),
} }));
const selection = () => ({ target: { files: [new File(['photo'], 'portrait.jpg', { type: 'image/jpeg' })], value: 'portrait.jpg' } }) as unknown as ChangeEvent<HTMLInputElement>;

describe('avatar crop import', () => {
  it('has no pending photo while the account is loading', () => {
    const { result } = renderHook(() => useAvatarCrop(undefined, mocks.saved));
    expect(result.current.photo).toBeNull();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.upload.mockResolvedValue({ error: null });
    mocks.eq.mockResolvedValue({ error: null });
    mocks.update.mockReturnValue({ eq: mocks.eq });
  });
  it('stages the photo and cancellation does not upload or update the profile', async () => {
    const { result } = renderHook(() => useAvatarCrop('owner', mocks.saved));
    await act(async () => { await result.current.select(selection()); });
    expect(result.current.photo).toBe('normalized-photo');
    expect(mocks.upload).not.toHaveBeenCalled();
    act(() => result.current.cancel());
    expect(result.current.photo).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('uploads only the confirmed crop and refreshes the owner avatar', async () => {
    const { result } = renderHook(() => useAvatarCrop('owner', mocks.saved));
    await act(async () => { await result.current.select(selection()); });
    await act(async () => { await result.current.save('square-cropped-jpeg'); });
    expect(mocks.upload).toHaveBeenCalledWith('owner/avatar.jpg', 'square-cropped-jpeg', expect.objectContaining({ contentType: 'image/jpeg' }));
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(mocks.saved).toHaveBeenCalledWith(expect.stringContaining('avatar.jpg?t='));
    expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['header', 'owner'] });
    expect(result.current.photo).toBeNull();
  });
  it('keeps the crop for retry and does not announce success after a failed upload', async () => {
    mocks.upload.mockResolvedValue({ error: new Error('Upload failed') });
    const { result } = renderHook(() => useAvatarCrop('owner', mocks.saved));
    await act(async () => { await result.current.select(selection()); });
    await act(async () => { await expect(result.current.save('crop')).rejects.toThrow('Upload failed'); });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.saved).not.toHaveBeenCalled();
    expect(result.current.photo).toBe('normalized-photo');
  });
});