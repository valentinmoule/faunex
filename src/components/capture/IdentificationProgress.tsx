import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { IdentifyStage } from '@/hooks/useAnimalIdentification';
import MascotScene from '@/components/MascotScene';
import { foxBinoculars } from '@/assets/mascot';

// Presentation beats, not server milestones or a completion estimate.
const BEATS = [0, 3_000, 7_000, 12_000, 18_000];

export default function IdentificationProgress({ stage }: { stage: IdentifyStage }) {
  const { t } = useTranslation();
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    setBeat(0);
    if (stage !== 'analyzing') return;
    const timers = BEATS.slice(1).map((delay, index) =>
      window.setTimeout(() => setBeat(index + 1), delay),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [stage]);

  const special = stage === 'compressing' ? 'preparing' : stage === 'retrying' ? 'retrying' : null;
  const key = special ? `capture.identify.${special}` : `capture.identify.beats.${beat}`;

  return (
    <div className="text-center w-full max-w-xs">
      <div aria-hidden="true" className="identify-fox-stage">
        <span className="identify-fox-halo" />
        <MascotScene src={foxBinoculars} className="fox-fur identify-fox" />
      </div>
      <div role="status" aria-live="polite" aria-atomic="true" className="min-h-[88px]">
        <div key={key} className="identify-beat">
          <p className="text-primary-foreground font-display font-semibold text-base leading-snug">
            {t(special ? key : `${key}.title`)}
          </p>
          <p className="text-primary-foreground/70 text-xs leading-relaxed mt-2">
            {t(special ? `${key}Hint` : `${key}.hint`)}
          </p>
        </div>
      </div>
      <div aria-hidden="true" className="flex justify-center items-center gap-2 mt-3">
        {BEATS.map((_, index) => (
          <span key={index} className={`h-1.5 rounded-full motion-safe:transition-all motion-safe:duration-500 ${index === (special ? 0 : beat) ? 'w-5 bg-primary motion-safe:animate-pulse' : 'w-1.5 bg-primary-foreground/25'}`} />
        ))}
      </div>
    </div>
  );
}