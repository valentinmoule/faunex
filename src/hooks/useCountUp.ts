import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Fait défiler un nombre vers sa nouvelle valeur quand il augmente.
 * La première valeur, une baisse ou un changement de `scope` (autre compte) s'affichent d'un coup.
 * `gains` s'incrémente à chaque hausse : il sert de clé pour rejouer un effet visuel.
 */
export function useCountUp(value: number | null, scope: unknown, duration = 900) {
  const [shown, setShown] = useState(value);
  const [gains, setGains] = useState(0);
  const last = useRef<{ value: number | null; scope: unknown }>({ value, scope });

  useEffect(() => {
    const prev = last.current;
    last.current = { value, scope };
    if (value === null || prev.value === null || prev.scope !== scope || value <= prev.value || reduced()) {
      setShown(value);
      return;
    }
    const from = prev.value;
    const start = performance.now();
    let raf = 0;
    setGains((g) => g + 1);
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); setShown(value); };
  }, [value, scope, duration]);

  return { shown: shown ?? value, gains };
}
