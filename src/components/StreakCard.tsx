import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, Flame } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { captureStreak, streakDayKey } from '@/lib/captureStreak';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';
import ExpeditionContours from '@/components/ExpeditionContours';

/** Série de jours de capture, en tête des Défis : la flamme s'allume le jour où la série avance. */
export default function StreakCard({ userId }: { userId?: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const today = streakDayKey(new Date());
  const { data } = useQuery({
    queryKey: ['capture-streak', userId, today], enabled: !!userId, staleTime: 60_000, refetchOnMount: 'always',
    queryFn: async () => {
      // Les captures les plus récentes suffisent : la série se lit en remontant depuis aujourd'hui.
      const { data: rows, error } = await supabase.from('captures').select('created_at')
        .eq('user_id', userId!).eq('status', 'approved').order('created_at', { ascending: false }).limit(1000);
      if (error) throw error;
      return (rows ?? []).map((r) => r.created_at as string);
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
  const hint = done ? t('challenges.streak.hintDone') : current > 0 ? t('challenges.streak.hintKeep') : t('challenges.streak.hintStart');
  const body = (
    <>
      <ExpeditionContours />
      <div className="flex items-center gap-4">
        <span aria-hidden className="streak-flame" data-on={current > 0} data-done={done}>
          <Flame />
        </span>
        <div className="min-w-0 flex-1">
          <p className="xp-kicker">{t('challenges.streak.label')}</p>
          <p key={current} className="streak-count xp-figure mt-1.5">{current}<small>{t('challenges.streak.days', { count: current }).replace(/^\s*\d+\s*/, '')}</small></p>
        </div>
      </div>
      <ol aria-hidden className="streak-week">
        {streak.week.map((day) => (
          <li key={day.key}>
            <span className="streak-letter" data-today={day.today}>{weekday.format(day.date)}</span>
            <span className="streak-day" data-done={day.done} data-today={day.today} data-future={day.future}>
              {day.done && <Check className="h-4 w-4" strokeWidth={4} />}
            </span>
          </li>
        ))}
      </ol>
      <p className="xp-note mt-3">{hint}</p>
    </>
  );
  const className = 'streak-card xp-panel quest-card-enter block w-full p-5 text-left';
  return done
    ? <section aria-label={t('challenges.streak.label')} className={className} data-celebrate={celebrate} onAnimationEnd={(e) => { if (e.animationName === 'streak-celebrate') setCelebrate(false); }}>{body}</section>
    : <button type="button" onClick={() => { hapticTap(); navigate('/capture'); }} className={className}>{body}</button>;
}
