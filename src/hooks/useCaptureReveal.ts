import { useCallback, useEffect, useRef, useState } from 'react';
import { type Rarity, RARITY_RANK, normalizeRarity } from '@/data/mockData';
import type { AnimalResult } from '@/types/capture';
import { playSfx } from '@/lib/sfx';

/** Délai entre le retournement de la carte et l'éclat shiny : la carte se pose, puis « bim ». */
export const SHINY_REVEAL_DELAY = 760;

export type RevealPhase = 'idle' | 'charging' | 'burst' | 'done';

/** Durées (ms) : plus l'espèce est rare, plus la montée et l'explosion durent. */
export const revealTimings = (rarity: Rarity) => {
  const rank = RARITY_RANK[rarity] ?? 0;
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return { charge: 0, burst: 700 };
  return { charge: 700 + rank * 180, burst: 1600 + rank * 230 };
};

const vibrate = (p: number | number[]) => {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(p);
  } catch {
    /* unsupported */
  }
};

const nativeImpact = (heavy: boolean) => {
  void import('@capacitor/haptics')
    .then(({ Haptics, ImpactStyle }) =>
      Haptics.impact({ style: heavy ? ImpactStyle.Heavy : ImpactStyle.Medium }),
    )
    .catch(() => {});
};

/** Orchestration de la révélation : montée (charging) → explosion (burst), qui reste affichée
 *  avec ses actions. La fiche (done) n'apparaît que sur demande (doublon à comparer). */
export const useCaptureReveal = (onReveal: (animal: AnimalResult) => void) => {
  const [revealPhase, setRevealPhase] = useState<RevealPhase>('idle');
  const [revealRarity, setRevealRarity] = useState<Rarity>('common');
  const [revealAnimal, setRevealAnimal] = useState<AnimalResult | null>(null);
  const [revealShiny, setRevealShiny] = useState(false);
  const timers = useRef<number[]>([]);
  const animalRef = useRef<AnimalResult | null>(null);

  const clear = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const reset = useCallback(() => {
    clear();
    setRevealPhase('idle');
    setRevealShiny(false);
  }, []);

  const burstNow = useCallback(
    (animal: AnimalResult, rarity: Rarity) => {
      const rank = RARITY_RANK[rarity] ?? 0;
      setRevealPhase('burst');
      onReveal(animal);
      vibrate(rank >= 6 ? [120, 60, 160, 60, 260] : rank >= 3 ? [90, 50, 140] : [45]);
      nativeImpact(rank >= 3);
      if (rank >= 6) timers.current.push(window.setTimeout(() => nativeImpact(true), 380));
      // Shiny : la carte se pose d'abord normalement, puis l'éclat tombe presque aussitôt.
      if (animal.shiny) {
        const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        timers.current.push(window.setTimeout(() => {
          setRevealShiny(true);
          vibrate([70, 40, 70, 40, 220]);
          nativeImpact(true);
          playSfx('shiny');
          timers.current.push(window.setTimeout(() => nativeImpact(true), 260));
        }, reduced ? 0 : SHINY_REVEAL_DELAY));
      }
    },
    [onReveal],
  );

  const triggerReveal = useCallback(
    (animal: AnimalResult) => {
      clear();
      const rarity = normalizeRarity(animal.rarity);
      const rank = RARITY_RANK[rarity] ?? 0;
      const t = revealTimings(rarity);
      animalRef.current = animal;
      setRevealAnimal(animal);
      setRevealRarity(rarity);
      setRevealShiny(false);
      setRevealPhase('charging');
      // Battements qui accélèrent pendant la montée.
      const ticks = Math.min(2 + rank, 8);
      vibrate(Array.from({ length: ticks * 2 - 1 }, (_, i) => (i % 2 ? Math.max(60 - i * 5, 20) : 18 + i * 2)));
      timers.current.push(window.setTimeout(() => burstNow(animal, rarity), t.charge));
    },
    [burstNow],
  );

  /** Tap pendant la montée : la carte se retourne tout de suite. */
  const skip = useCallback(() => {
    const animal = animalRef.current;
    if (!animal || revealPhase !== 'charging') return;
    clear();
    burstNow(animal, normalizeRarity(animal.rarity));
  }, [burstNow, revealPhase]);

  /** Bascule sur la fiche détaillée (comparaison avec un doublon). */
  const showDetails = useCallback(() => {
    clear();
    setRevealPhase('done');
  }, []);

  /** Retour à la carte déjà révélée (sortie du formulaire « autre espèce ») : ni vibration ni nouvelle révélation. */
  const resume = useCallback(() => {
    clear();
    if (animalRef.current) {
      setRevealPhase('burst');
      // Le shiny appartient au tirage déjà fait : on le retrouve tel quel, sans rejouer l'éclat.
      setRevealShiny(Boolean(animalRef.current.shiny));
    }
  }, []);

  return { revealPhase, revealRarity, revealAnimal, revealShiny, triggerReveal, reset, skip, showDetails, resume };
};
