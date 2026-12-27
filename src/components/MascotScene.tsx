import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/**
 * Scène animée de la mascotte (voir `@/assets/mascot`). Quand l'appareil demande
 * moins d'animations, la même scène est figée sur sa première image.
 */
export default function MascotScene({ src, className = '' }: { src: string; className?: string }) {
  const still = usePrefersReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!still) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      const ctx = canvas.current?.getContext('2d');
      if (cancelled || !ctx) return;
      const scale = Math.min(400 / image.width, 400 / image.height);
      ctx.clearRect(0, 0, 400, 400);
      ctx.drawImage(image, (400 - image.width * scale) / 2, (400 - image.height * scale) / 2, image.width * scale, image.height * scale);
    };
    image.src = src;
    return () => { cancelled = true; };
  }, [src, still]);
  return still
    ? <canvas ref={canvas} width={400} height={400} aria-hidden className={`object-contain ${className}`} />
    : <img src={src} alt="" aria-hidden draggable={false} className={`object-contain ${className}`} />;
}
