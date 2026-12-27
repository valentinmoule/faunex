import { useEffect, useState, type ReactNode } from 'react';
import { Camera } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { hapticTap } from '@/lib/haptics';
import { SwirlCardsBackdrop } from '@/components/SwirlCardsBackdrop';
import { Button } from '@/components/ui/button';
import MascotScene from '@/components/MascotScene';
import { foxPhoto } from '@/assets/mascot';

interface EmptyCaptureStateProps {
  userName?: string;
  onCapture: () => void;
  /** Contenu affiché au-dessus du message, sans décaler son centrage. */
  header?: ReactNode;
}


const useTypewriter = (lines: string[], speed = 22, pause = 240) => {
  const [lineIndex, setLineIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (lineIndex >= lines.length) {
      setDone(true);
      return;
    }
    if (charIndex < lines[lineIndex].length) {
      const id = window.setTimeout(() => setCharIndex((c) => c + 1), speed);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      setLineIndex((i) => i + 1);
      setCharIndex(0);
    }, pause);
    return () => window.clearTimeout(id);
  }, [lineIndex, charIndex, lines, speed, pause]);

  const visible = lines.map((line, i) => {
    if (i < lineIndex) return line;
    if (i === lineIndex) return line.slice(0, charIndex);
    return '';
  });

  const activeLine = done ? -1 : lineIndex;

  return { visible, done, activeLine };
};

export const EmptyCaptureState = ({ userName, onCapture, header }: EmptyCaptureStateProps) => {
  const { t } = useTranslation();
  const name = userName || t('bestiary.emptyCapture.explorer');
  const lines = [
    t('bestiary.emptyCapture.greeting', { name }),
    t('bestiary.emptyCapture.line1'),
    t('bestiary.emptyCapture.line2'),
  ];
  const { visible, done, activeLine } = useTypewriter(lines, 22, 240);

  return (
    <div className="relative flex flex-col items-center justify-center min-h-[80svh] px-4 text-center">
      <SwirlCardsBackdrop />
      {header && <div className="absolute inset-x-0 top-0 z-20 text-left">{header}</div>}
      <div className="relative z-10 w-full max-w-sm px-2 py-4">
        <MascotScene src={foxPhoto} className="fox-fur empty-state-fox mx-auto mb-3 h-36 w-36" />
        <div className="space-y-2.5 mb-8 min-h-[6.5rem]" aria-live="polite" aria-atomic="false">
          <p className="text-[1.6rem] font-display font-bold text-foreground leading-tight tracking-tight">
            {visible[0]}
            {activeLine === 0 && (
              <span className="inline-block w-0.5 h-6 ml-1 align-middle bg-primary animate-pulse" aria-hidden="true" />
            )}
          </p>
          <p className="text-[0.95rem] font-body text-foreground/80 leading-relaxed">
            {visible[1]}
            {activeLine === 1 && (
              <span className="inline-block w-0.5 h-4 ml-0.5 align-middle bg-primary/70 animate-pulse" aria-hidden="true" />
            )}
          </p>
          <p className="text-sm font-body text-muted-foreground leading-relaxed">
            {visible[2]}
            {activeLine === 2 && (
              <span className="inline-block w-0.5 h-4 ml-0.5 align-middle bg-primary/70 animate-pulse" aria-hidden="true" />
            )}
          </p>
        </div>

        <Button
          onClick={() => {
            hapticTap();
            onCapture();
          }}
          className={`
            w-full inline-flex items-center justify-center gap-2
            h-auto px-4 py-4 rounded-full
            bg-primary text-primary-foreground
            font-display font-semibold text-[0.9rem] leading-none
            ${done ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'}
          `}
          aria-label={t('bestiary.emptyCapture.cta')}
        >
          <Camera className="w-[1.05rem] h-[1.05rem] shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{t('bestiary.emptyCapture.cta')}</span>
        </Button>
      </div>
    </div>
  );
};

export default EmptyCaptureState;
