import { useEffect, useRef, useState } from 'react';

const MUTE_KEY = 'faunex-recap-muted';

/** One uninterrupted soundtrack per recap, never per slide. */
export function useRecapMusic(source: string, paused: boolean) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(MUTE_KEY) === 'true'; } catch { return false; }
  });
  const [hidden, setHidden] = useState(() => document.hidden);

  useEffect(() => {
    const track = new Audio(source);
    track.loop = true;
    track.volume = 0.35;
    track.preload = 'auto';
    audio.current = track;
    const visibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      audio.current = null;
      track.pause();
      track.removeAttribute('src');
      track.load();
    };
  }, [source]);

  useEffect(() => {
    const track = audio.current;
    if (!track) return;
    let cancelled = false;
    track.muted = muted;
    if (muted || paused || hidden) track.pause();
    else void track.play().catch(() => { if (!cancelled) setMuted(true); });
    return () => { cancelled = true; };
  }, [source, muted, paused, hidden]);

  const toggleMute = () => {
    const next = !muted;
    try { localStorage.setItem(MUTE_KEY, String(next)); } catch { /* Storage can be unavailable. */ }
    setMuted(next);
    // Start inside the tap, not after it: Safari may require user activation.
    const track = audio.current;
    if (!next && !paused && !hidden && track) {
      track.muted = false;
      void track.play().catch(() => setMuted(true));
    }
  };

  return { muted, toggleMute };
}