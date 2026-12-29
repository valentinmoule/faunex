import { useEffect, useRef, useState } from 'react';
import { foxPeek } from '@/assets/mascot';

/**
 * Fiche espèce — « Le saviez-vous ? ».
 * Carte calme ; le petit renard se hisse derrière le bord, cligne des yeux, quand le bloc entre à l'écran.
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
          <span className="funfact-fox">
            <img src={foxPeek} alt="" width={360} height={324} decoding="async" draggable={false} />
            <svg className="funfact-lids" viewBox="0 0 360 324">
              {[[133, 157.5], [243.7, 182.5]].map(([x, y]) => (
                <g key={x}>
                  <circle cx={x} cy={y} r="17" />
                  <path d={`M${x - 11} ${y + 1} Q${x} ${y + 9} ${x + 11} ${y + 1}`} />
                </g>
              ))}
            </svg>
          </span>
        </span>
        <h3 className="funfact-title font-display">{title}</h3>
        <p className="funfact-text">{text}</p>
      </div>
    </section>
  );
}
