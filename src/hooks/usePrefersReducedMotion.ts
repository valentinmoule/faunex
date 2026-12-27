import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const read = () => typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches;

/** Suit le réglage « réduire les animations » de l'appareil. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(read);
  useEffect(() => {
    const media = window.matchMedia?.(QUERY);
    if (!media) return;
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  return reduced;
}
