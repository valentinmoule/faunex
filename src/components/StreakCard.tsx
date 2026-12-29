import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import flameArt from '@/assets/quests/streak-flame.webp';
import { supabase } from '@/integrations/supabase/client';
import { captureStreak, streakDayKey } from '@/lib/captureStreak';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';

/** Série de jours actifs (capture ou étape d'Académie), en tête des Défis : la flamme s'allume le jour où la série avance. */
export default function StreakCard({ userId }: { userId?: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const today = streakDayKey(new Date());
  const { data } = useQuery({
    queryKey: ['capture-streak', userId, today], enabled: !!userId, staleTime: 60_000, refetchOnMount: 'always',
    queryFn: async () => {
      // Un jour compte dès qu'il porte une capture validée ou une étape d'Académie terminée.
      // Les lignes les plus récentes suffisent : la série se lit en remontant depuis aujourd'hui.
      const [captures, lessons] = await Promise.all([
        supabase.from('captures').select('created_at')
          .eq('user_id', userId!).eq('status', 'approved').order('created_at', { ascending: false }).limit(1000),
        supabase.from('learning_completions').select('completed_at')
          .eq('user_id', userId!).order('completed_at', { ascending: false }).limit(1000),
      ]);
      if (captures.error) throw captures.error;
      if (lessons.error) throw lessons.error;
      return [
        ...(captures.data ?? []).map((r) => r.created_at as string),
        ...(lessons.data ?? []).map((r) => r.completed_at as string),
      ];
    },
  });
  const streak = data ? captureStreak(data) : null;

  // La série vient d'avancer aujourd'hui : on le fête une seule fois par jour.
  const [celebrate, setCelebrate] = useState(false);
  const done = !!streak?.todayDone;
  const current = streak?.current ?? 0;
  useEffect(() => {
    if (!userId || !done) return;
    const key = `faunex.streak.seen:${userId}`;
    try {
      if (localStorage.getItem(key) === today) return;
      localStorage.setItem(key, today);
    } catch { return; }
    setCelebrate(true);
    hapticSuccess();
    playSfx('streak');
  }, [userId, done, today]);

  if (!streak) return null;
  const weekday = new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, { weekday: 'narrow' });
  const body = (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="calm-kicker">{t('challenges.streak.label')}</p>
          <p key={current} className="streak-count calm-figure mt-2">{current}<small>{t('challenges.streak.days', { count: current }).replace(/^\s*\d+\s*/, '')}</small></p>
        </div>
        <img src={flameArt} alt="" aria-hidden width={64} height={64} className="streak-flame" data-on={current > 0} data-done={done} />
      </div>
      <ol aria-hidden className="streak-week">
        {streak.week.map((day) => (
          <li key={day.key}>
            <span className="streak-letter" data-today={day.today}>{weekday.format(day.date)}</span>
            <span className="streak-day" data-done={day.done} data-today={day.today} data-future={day.future}>
              {day.done && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
  const className = 'streak-card calm-card calm-enter block w-full p-5 text-left';
  return done
    ? <section aria-label={t('challenges.streak.label')} className={className} data-celebrate={celebrate} onAnimationEnd={(e) => { if (e.animationName === 'streak-celebrate') setCelebrate(false); }}>{body}</section>
    : <button type="button" onClick={() => { hapticTap(); navigate('/capture'); }} className={`${className} calm-press`}>{body}</button>;
}
