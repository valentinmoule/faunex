/**
 * Petits sons d'interface, synthétisés (aucun fichier à charger) et très discrets.
 * Activés par défaut, coupés depuis les réglages ; le choix reste sur l'appareil.
 */
export type Sfx = 'like' | 'claim' | 'badge' | 'levelUp' | 'streak' | 'shiny';

const KEY = 'faunex.sfx';
type Note = { f: number; at: number; dur: number; gain?: number; to?: number };

/** Timbre doux façon marimba : notes courtes, attaque nette, extinction rapide. */
const SCORES: Record<Sfx, Note[]> = {
  like: [{ f: 620, to: 930, at: 0, dur: 0.13, gain: 0.07 }],
  claim: [{ f: 659, at: 0, dur: 0.2 }, { f: 880, at: 0.085, dur: 0.3 }],
  badge: [{ f: 523, at: 0, dur: 0.2 }, { f: 659, at: 0.09, dur: 0.2 }, { f: 784, at: 0.18, dur: 0.38 }],
  streak: [{ f: 392, at: 0, dur: 0.18 }, { f: 587, at: 0.09, dur: 0.32 }],
  // Carte shiny : arpège cristallin montant, deux scintillements aigus à la fin.
  shiny: [
    { f: 784, at: 0, dur: 0.18 }, { f: 1047, at: 0.07, dur: 0.2 }, { f: 1319, at: 0.14, dur: 0.24 },
    { f: 1568, at: 0.22, dur: 0.5 }, { f: 2093, at: 0.34, dur: 0.45, gain: 0.035 }, { f: 2637, at: 0.46, dur: 0.4, gain: 0.025 },
  ],
  levelUp: [
    { f: 523, at: 0, dur: 0.22 }, { f: 659, at: 0.1, dur: 0.22 }, { f: 784, at: 0.2, dur: 0.24 },
    { f: 1047, at: 0.32, dur: 0.6 }, { f: 1319, at: 0.44, dur: 0.5, gain: 0.04 },
  ],
};

export const sfxEnabled = (): boolean => {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
};
export const setSfxEnabled = (on: boolean) => {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* private mode */ }
};

let ctx: AudioContext | null = null;
const context = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
};

/** Joue un son si l'explorateur ne les a pas coupés. Ne lève jamais d'erreur. */
export function playSfx(name: Sfx) {
  if (!sfxEnabled() || (typeof document !== 'undefined' && document.hidden)) return;
  const ac = context();
  if (!ac) return;
  try {
    const start = ac.currentTime + 0.01;
    for (const n of SCORES[name]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const peak = n.gain ?? 0.06;
      const t = start + n.at;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, t);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t + n.dur * 0.7);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + n.dur + 0.03);
    }
  } catch { /* audio indisponible */ }
}

// Les navigateurs n'autorisent le son qu'après un premier geste : on prépare la sortie à ce moment-là,
// pour qu'une récompense arrivée plus tard (passage de niveau) puisse se faire entendre.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { if (sfxEnabled()) context(); }, { once: true, passive: true });
}
