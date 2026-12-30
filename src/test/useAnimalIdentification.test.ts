import { renderHook, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invokeMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } }),
    },
    functions: {
      invoke: (...args: unknown[]) => invokeMock(...args),
    },
  },
}));

vi.mock('@/lib/imageProcessing', () => ({
  compressForAI: vi.fn(async (url: string) => url),
  dataUrlBytes: vi.fn(() => 120_000),
  hashDataUrl: vi.fn(async (url: string) => `hash-${url.slice(-6)}`.padEnd(64, '0')),
}));

vi.mock('@/lib/dataset', () => ({
  logDatasetEvent: vi.fn(),
  setPendingImageHash: vi.fn(),
}));

vi.mock('@/lib/haptics', () => ({
  hapticSuccess: vi.fn(),
}));

import { useAnimalIdentification } from '@/hooks/useAnimalIdentification';

describe('useAnimalIdentification', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    localStorage.clear();
  });

  it('sends the photo in a single identify-animal call without an upfront probe', async () => {
    invokeMock.mockResolvedValueOnce({
      data: {
        success: true,
        animal: {
          animal_name: 'Renard roux',
          scientific_name: 'Vulpes vulpes',
          category: 'Mammifères',
          rarity: 'common',
        },
      },
      error: null,
    });

    const { result } = renderHook(() => useAnimalIdentification());
    let outcome: Awaited<ReturnType<typeof result.current.identify>> | undefined;
    await act(async () => {
      outcome = await result.current.identify('data:image/jpeg;base64,photo1');
    });

    expect(outcome?.status).toBe('identified');
    expect(invokeMock).toHaveBeenCalledTimes(1);
    const [fnName, opts] = invokeMock.mock.calls[0]!;
    expect(fnName).toBe('identify-animal');
    expect(opts.body.probe).toBeUndefined();
    expect(opts.body.imageBase64).toBe('data:image/jpeg;base64,photo1');
    expect(typeof opts.body.requestId).toBe('string');
  });

  it('keeps the analyzed photo out of the persistent local cache', async () => {
    const photo = `data:image/jpeg;base64,${'a'.repeat(2048)}`;
    invokeMock.mockResolvedValueOnce({
      data: {
        success: true,
        animal: {
          animal_name: 'Renard roux',
          scientific_name: 'Vulpes vulpes',
          category: 'Mammifères',
          rarity: 'common',
        },
      },
      error: null,
    });

    const { result } = renderHook(() => useAnimalIdentification());
    let outcome: Awaited<ReturnType<typeof result.current.identify>> | undefined;
    await act(async () => {
      outcome = await result.current.identify(photo);
    });

    expect(outcome).toMatchObject({ status: 'identified', animal: { analyzed_image: photo } });
    const raw = localStorage.getItem('faunex.identify.cache.v1');
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('analyzed_image');
    expect(raw).not.toContain(photo);
    const cached = JSON.parse(raw!);
    expect(Object.values(cached)[0]).toMatchObject({
      outcome: { status: 'identified', animal: { animal_name: 'Renard roux' } },
    });
  });

  it('recovers from a dropped network response by probing the server cache', async () => {
    vi.useFakeTimers();
    invokeMock
      .mockRejectedValueOnce(new Error('network dropped'))
      .mockResolvedValueOnce({
        data: {
          success: true,
          cached: true,
          animal: {
            animal_name: 'Mésange charbonnière',
            scientific_name: 'Parus major',
            category: 'Oiseaux',
            rarity: 'common',
          },
        },
        error: null,
      });

    const { result } = renderHook(() => useAnimalIdentification());
    let outcome: Awaited<ReturnType<typeof result.current.identify>> | undefined;
    await act(async () => {
      const p = result.current.identify('data:image/jpeg;base64,photo2');
      await vi.advanceTimersByTimeAsync(2_100);
      outcome = await p;
    });
    vi.useRealTimers();

    expect(outcome?.status).toBe('identified');
    expect(invokeMock).toHaveBeenCalledTimes(2);
    expect(invokeMock.mock.calls[0]![1].body.probe).toBeUndefined();
    expect(invokeMock.mock.calls[1]![1].body.probe).toBe(true);
  });
});