import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecapMusic } from './useRecapMusic';

describe('recap soundtrack', () => {
  let track: { loop: boolean; volume: number; muted: boolean; preload: string; currentTime: number; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; load: ReturnType<typeof vi.fn>; removeAttribute: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    localStorage.clear();
    track = { loop: false, volume: 1, muted: false, preload: '', currentTime: 8, play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), load: vi.fn(), removeAttribute: vi.fn() };
    vi.stubGlobal('Audio', vi.fn(function () { return track; }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('loops at low volume and keeps its position through slide pauses', () => {
    const { rerender } = renderHook(({ paused }) => useRecapMusic('/folk.mp3', paused), { initialProps: { paused: false } });
    expect(track.loop).toBe(true);
    expect(track.volume).toBe(0.35);
    expect(track.play).toHaveBeenCalled();
    rerender({ paused: true });
    expect(track.pause).toHaveBeenCalled();
    rerender({ paused: false });
    expect(track.currentTime).toBe(8);
    expect(Audio).toHaveBeenCalledTimes(1);
  });

  it('remembers mute and resumes only when explicitly unmuted', () => {
    localStorage.setItem('faunex-recap-muted', 'true');
    const { result } = renderHook(() => useRecapMusic('/folk.mp3', false));
    expect(track.play).not.toHaveBeenCalled();
    act(() => result.current.toggleMute());
    expect(result.current.muted).toBe(false);
    expect(track.play).toHaveBeenCalled();
    act(() => result.current.toggleMute());
    expect(track.muted).toBe(true);
    expect(localStorage.getItem('faunex-recap-muted')).toBe('true');
  });

  it('falls back to mute when autoplay is blocked', async () => {
    track.play.mockRejectedValue(new Error('NotAllowedError'));
    const { result } = renderHook(() => useRecapMusic('/folk.mp3', false));
    await waitFor(() => expect(result.current.muted).toBe(true));
  });

  it('releases audio on close so nothing plays outside the recap', () => {
    const { unmount } = renderHook(() => useRecapMusic('/folk.mp3', false));
    unmount();
    expect(track.pause).toHaveBeenCalled();
    expect(track.removeAttribute).toHaveBeenCalledWith('src');
    expect(track.load).toHaveBeenCalled();
  });

  it('pauses in the background and resumes on return', () => {
    renderHook(() => useRecapMusic('/folk.mp3', false));
    const calls = track.play.mock.calls.length;
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(track.pause).toHaveBeenCalled();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(track.play.mock.calls.length).toBeGreaterThan(calls);
    vi.restoreAllMocks();
  });
});