import { useCallback, useEffect, useRef } from 'react';

/**
 * Distingue un appui simple d'un double appui sur un même élément (clé).
 * L'appui simple n'agit qu'après le délai, pour laisser sa chance au second appui.
 */
export function useDoubleTap<K>(onSingle: (key: K) => void, onDouble: (key: K) => void, delay = 240) {
  const pending = useRef<{ key: K; timer: number } | null>(null);
  const handlers = useRef({ onSingle, onDouble });
  handlers.current = { onSingle, onDouble };
  useEffect(() => () => { if (pending.current) window.clearTimeout(pending.current.timer); }, []);
  return useCallback((key: K) => {
    const waiting = pending.current;
    if (waiting) {
      window.clearTimeout(waiting.timer);
      pending.current = null;
      if (waiting.key === key) { handlers.current.onDouble(key); return; }
      handlers.current.onSingle(waiting.key);
    }
    const timer = window.setTimeout(() => { pending.current = null; handlers.current.onSingle(key); }, delay);
    pending.current = { key, timer };
  }, [delay]);
}
