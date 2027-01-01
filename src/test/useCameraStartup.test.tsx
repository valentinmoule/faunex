import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCamera } from '@/hooks/useCamera';
vi.mock('sonner', () => ({ toast: { error: vi.fn(), info: vi.fn() } }));
let camera: ReturnType<typeof useCamera>;
function CameraHarness() {
  camera = useCamera({ paused: false });
  return <><video ref={camera.videoRef} /><canvas ref={camera.canvasRef} /></>;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}
let getUserMedia: ReturnType<typeof vi.fn>;
let track: any;
let stream: any;
let draw: ReturnType<typeof vi.fn>;
beforeEach(() => {
  track = {
    readyState: 'live', stop: vi.fn(() => { track.readyState = 'ended'; }),
    getCapabilities: () => ({ width: { max: 3840 }, height: { max: 2160 }, focusMode: ['continuous'], exposureMode: ['continuous'], whiteBalanceMode: ['continuous'] }),
    getSettings: () => ({ width: 1920, height: 1080 }),
    applyConstraints: vi.fn().mockResolvedValue(undefined),
  };
  stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  getUserMedia = vi.fn().mockResolvedValue(stream);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 3840 });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 2160 });
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => 4 });
  draw = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: draw, translate: vi.fn(), scale: vi.fn() } as any);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,photo');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('Camera startup without lowering photo quality', () => {
  it('shows the preview before tuning resolves, still requests 4K and waits before saving a video photo', async () => {
    const tuning = deferred<void>();
    track.applyConstraints.mockImplementationOnce(() => tuning.promise);
    render(<CameraHarness />);
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 30 } }, audio: false });
    expect(track.applyConstraints).toHaveBeenCalledWith({ width: { ideal: 3840 }, height: { ideal: 2160 } });
    let photo: Promise<string | null>;
    act(() => { photo = camera.captureStill(); });
    expect(draw).not.toHaveBeenCalled();
    expect(camera.grabFrame()).toBeNull();
    await act(async () => { tuning.resolve(); await photo!; });
    expect(await photo!).toBe('data:image/jpeg;base64,photo');
    expect(track.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ focusMode: 'continuous' }, { exposureMode: 'continuous' }, { whiteBalanceMode: 'continuous' }] });
    expect(camera.canvasRef.current?.width).toBe(3840);
    expect(camera.canvasRef.current?.height).toBe(2160);
    expect(HTMLCanvasElement.prototype.toDataURL).toHaveBeenCalledWith('image/jpeg', 0.94);
  });
  it('preserves real still capture after tuning instead of using the preview', async () => {
    const takePhoto = vi.fn().mockResolvedValue(new Blob(['x'.repeat(11000)], { type: 'image/jpeg' }));
    vi.stubGlobal('ImageCapture', class { takePhoto = takePhoto; });
    render(<CameraHarness />);
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    let result: string | null = null;
    await act(async () => { result = await camera.captureStill(); });
    expect(result).toMatch(/^data:image\/jpeg;base64,/);
    expect(takePhoto).toHaveBeenCalledOnce();
    expect(draw).not.toHaveBeenCalled();
  });
  it('keeps a usable preview and photo if optional tuning is refused', async () => {
    track.applyConstraints.mockRejectedValue(new DOMException('Unsupported', 'OverconstrainedError'));
    render(<CameraHarness />);
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    let photo: string | null = null;
    await act(async () => { photo = await camera.captureStill(); });
    expect(photo).toBe('data:image/jpeg;base64,photo');
    expect(camera.cameraActive).toBe(true);
  });
  it('stops a stream arriving after leaving the screen', async () => {
    const opening = deferred<MediaStream>();
    getUserMedia.mockReturnValue(opening.promise);
    const { unmount } = render(<CameraHarness />);
    unmount();
    await act(async () => { opening.resolve(stream); });
    expect(track.stop).toHaveBeenCalledOnce();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });
  it('does not start several camera requests on focus while opening', async () => {
    const opening = deferred<MediaStream>();
    getUserMedia.mockReturnValue(opening.promise);
    render(<CameraHarness />);
    act(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('pageshow')); });
    expect(getUserMedia).toHaveBeenCalledOnce();
    await act(async () => { opening.resolve(stream); });
  });
  it('does not save a stale photo when leaving during quality tuning', async () => {
    const tuning = deferred<void>();
    track.applyConstraints.mockImplementationOnce(() => tuning.promise);
    const { unmount } = render(<CameraHarness />);
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    const photo = camera.captureStill();
    unmount();
    tuning.resolve();
    expect(await photo).toBeNull();
    expect(draw).not.toHaveBeenCalled();
  });
  it('does not retry a denied camera permission four times', async () => {
    getUserMedia.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    const { toast } = await import('sonner');
    render(<CameraHarness />);
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(camera.cameraActive).toBe(false);
  });
  it('remembers an accepted fallback per camera but still attempts the maximum-quality tuning', async () => {
    render(<CameraHarness />);
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    getUserMedia.mockClear();
    getUserMedia.mockRejectedValueOnce(new DOMException('Unsupported resolution', 'OverconstrainedError')).mockResolvedValue(stream);
    act(() => { camera.switchCamera(); });
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    expect(getUserMedia.mock.calls[1][0].video.width).toEqual({ ideal: 2560 });
    cleanup();
    track.readyState = 'live';
    getUserMedia.mockClear();
    render(<CameraHarness />);
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    getUserMedia.mockClear();
    act(() => { camera.switchCamera(); });
    await waitFor(() => expect(camera.cameraActive).toBe(true));
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(getUserMedia.mock.calls[0][0].video.width).toEqual({ ideal: 2560 });
    expect(track.applyConstraints).toHaveBeenCalledWith({ width: { ideal: 3840 }, height: { ideal: 2160 } });
  });
});
