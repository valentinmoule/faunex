type GyroState = 'unknown' | 'granted' | 'denied';

let gyroState: GyroState = 'unknown';
let inFlight: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function getRequestPermission(): (() => Promise<string>) | null {
  if (typeof window === 'undefined') return null;
  const fn = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } })
    .DeviceOrientationEvent?.requestPermission;
  return typeof fn === 'function' ? fn : null;
}

function notifyGranted() {
  for (const fn of Array.from(listeners)) {
    listeners.delete(fn);
    fn();
  }
}

/**
 * Must be invoked synchronously inside a user gesture (tap/click) on iOS Safari.
 * Remembers granted permission for the whole session and immediately attaches
 * any mounted HolographicCard waiting for orientation events.
 */
export function primeGyroscopePermission(): Promise<boolean> {
  const requestPermission = getRequestPermission();
  if (!requestPermission) {
    gyroState = 'granted';
    notifyGranted();
    return Promise.resolve(true);
  }
  if (gyroState === 'granted') {
    notifyGranted();
    return Promise.resolve(true);
  }
  if (gyroState === 'denied') return Promise.resolve(false);
  if (inFlight) return inFlight;

  inFlight = Promise.resolve()
    .then(() => requestPermission())
    .then((result) => {
      inFlight = null;
      if (result === 'granted') {
        gyroState = 'granted';
        notifyGranted();
        return true;
      }
      if (result === 'denied') gyroState = 'denied';
      return false;
    })
    .catch(() => {
      // Thrown when called outside a user gesture on iOS: keep 'unknown' so a real tap can retry.
      inFlight = null;
      return false;
    });

  return inFlight;
}

/**
 * Runs `onGranted` immediately when orientation events need no prompt or permission
 * was already granted in this session; otherwise waits for `primeGyroscopePermission()`
 * or a fallback user gesture.
 */
export function subscribeGyroPermission(onGranted: () => void): () => void {
  const requestPermission = getRequestPermission();
  if (!requestPermission || gyroState === 'granted') {
    onGranted();
    return () => {};
  }

  let active = true;
  const fire = () => {
    if (!active) return;
    active = false;
    cleanupFallback();
    onGranted();
  };
  const onGesture = () => { void primeGyroscopePermission(); };
  const cleanupFallback = () => {
    window.removeEventListener('touchend', onGesture);
    window.removeEventListener('click', onGesture);
  };

  listeners.add(fire);
  window.addEventListener('touchend', onGesture, { once: true, passive: true });
  window.addEventListener('click', onGesture, { once: true });

  return () => {
    active = false;
    listeners.delete(fire);
    cleanupFallback();
  };
}

/** Test-only helper to reset cached permission state between test cases. */
export function resetGyroPermissionForTests() {
  gyroState = 'unknown';
  inFlight = null;
  listeners.clear();
}