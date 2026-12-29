import { useEffect, useRef, useState } from 'react';
import { foxPeek } from '@/assets/mascot';

/**
 * Fiche espèce — « Le saviez-vous ? ».
 * Carte calme ; le renard pointe la tête depuis le bas de la carte quand le bloc entre à l'écran.
 */
export function FunFactCard({ title, text }: { title: string; text: string }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); observer.disconnect(); }
    }, { threshold: 0.6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);

  return (
    <section ref={ref} className="funfact" data-in={seen ? '' : undefined}>
      <div className="funfact-card">
        <span className="funfact-peek" aria-hidden="true">
          <img src={foxPeek} alt="" width={360} height={324} decoding="async" draggable={false} />
        </span>
        <h3 className="funfact-title font-display">{title}</h3>
        <p className="funfact-text">{text}</p>
      </div>
    </section>
  );
}
