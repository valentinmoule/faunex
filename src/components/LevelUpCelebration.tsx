import { useState, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { waitForShelveIdle } from '@/lib/shelveAnimation';
import { hapticDiscovery } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';
import MascotScene from '@/components/MascotScene';
import { foxJump } from '@/assets/mascot';

const CONFETTI = ['--amber', '--primary', '--forest-light', '--amber-light', '--learning-rust'];

/** Écran lumineux du passage de niveau : le renard saute, la médaille du niveau se pose, puis le message. */
export const LevelUpScreen = ({ level, reward, leaving, onClose }: { level: number; reward: string; leaving: boolean; onClose: () => void }) => {
  const { t } = useTranslation();
  // Tirage figé : les confettis ne changent pas de place quand l'écran se redessine.
  const pieces = useMemo(() => Array.from({ length: 34 }, (_, i) => ({
    id: i, left: Math.random() * 100, delay: 0.25 + Math.random() * 0.9, duration: 2.2 + Math.random() * 1.6,
    drift: (Math.random() - 0.5) * 130, spin: 320 + Math.random() * 520, size: 6 + Math.random() * 7,
    color: CONFETTI[i % CONFETTI.length], round: i % 3 === 0,
  })), []);
  return (
    <div className={`levelup-screen ${leaving ? 'is-leaving' : ''}`} onClick={onClose}>
      <div aria-hidden className="levelup-glow" />
      <div aria-hidden className="levelup-rays" />
      <div aria-hidden className="levelup-confetti">
        {pieces.map((p) => (
          <span key={p.id} className="confetti-piece" style={{
            left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.45,
            background: `hsl(var(${p.color}))`, borderRadius: p.round ? '50%' : '2px',
            '--confetti-delay': `${p.delay}s`, '--confetti-duration': `${p.duration}s`,
            '--confetti-drift': `${p.drift}px`, '--confetti-spin': `${p.spin}deg`,
          } as CSSProperties} />
        ))}
      </div>
      <div className="levelup-content" role="status" aria-live="polite">
        <MascotScene src={foxJump} className="fox-fur levelup-fox" />
        <div className="levelup-medal font-display" data-long={level > 99} aria-label={t('profile.levelUp.level', { level })}>
          <span aria-hidden>{level}</span>
        </div>
        <h2 className="levelup-rise mt-5 font-display text-[1.75rem] font-black leading-tight text-foreground" style={{ '--d': '.62s' } as CSSProperties}>
          {t('profile.levelUp.title')}
        </h2>
        <p className="levelup-rise mt-2 max-w-[280px] text-[0.95rem] leading-snug text-muted-foreground" style={{ '--d': '.74s' } as CSSProperties}>
          {reward}
        </p>
        <button type="button" onClick={onClose} className="levelup-rise game-button mt-7 h-12 w-full max-w-[260px] font-display text-[0.95rem]" style={{ '--d': '.95s' } as CSSProperties}>
          {t('challenges.continue')}
        </button>
      </div>
    </div>
  );
};

const LevelUpCelebration = () => {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [visible, setVisible] = useState(false);
  const [newLevel, setNewLevel] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef<number[]>([]);
  const clearTimers = () => { timers.current.forEach(window.clearTimeout); timers.current = []; };

  const dismiss = () => {
    clearTimers();
    setLeaving(true);
    timers.current.push(window.setTimeout(() => setVisible(false), 360));
  };
  const show = (level: number) => {
    clearTimers();
    setNewLevel(level);
    setLeaving(false);
    setVisible(true);
    hapticDiscovery();
    playSfx('levelUp');
    // Les écrans d'information se referment seuls ; « Continuer » ou un appui les ferme plus tôt.
    timers.current.push(window.setTimeout(dismiss, 6500));
  };
  const showRef = useRef(show);
  showRef.current = show;
  useEffect(() => clearTimers, []);

  // Aperçu en développement uniquement, pour contrôler l'écran sans gagner de niveau.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const preview = (e: Event) => showRef.current((e as CustomEvent<number>).detail || 12);
    window.addEventListener('faunex:preview-level-up', preview);
    return () => window.removeEventListener('faunex:preview-level-up', preview);
  }, []);

  useEffect(() => {
    if (!session?.user) return;

    // Store the last known level in sessionStorage
    const key = `faunex_level_${session.user.id}`;

    const channel = supabase
      .channel(`level-up-watch-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `user_id=eq.${session.user.id}`,
        },
        (payload) => {
          const updatedLevel = (payload.new as any)?.level;
          if (updatedLevel === undefined) return;

          const storedLevel = parseInt(sessionStorage.getItem(key) || '0', 10);
          if (updatedLevel > storedLevel) {
            sessionStorage.setItem(key, String(updatedLevel));
            // Attendre la fin du rangement de la carte dans le bestiaire.
            void waitForShelveIdle().then(() => showRef.current(updatedLevel));
          } else {
            sessionStorage.setItem(key, String(updatedLevel));
          }
        }
      )
      .subscribe();

    // Set initial level
    supabase
      .from('profiles')
      .select('level')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) sessionStorage.setItem(key, String(data.level));
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session]);

  if (!visible) return null;

  const reward = newLevel === 1 ? t('profile.levelUp.reward1')
    : newLevel <= 3 ? t('profile.levelUp.reward3')
    : newLevel <= 5 ? t('profile.levelUp.reward5')
    : newLevel <= 10 ? t('profile.levelUp.reward10')
    : t('profile.levelUp.rewardMax');

  return <LevelUpScreen level={newLevel} reward={reward} leaving={leaving} onClose={dismiss} />;
};

export default LevelUpCelebration;
