import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, Flame } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { captureStreak, streakDayKey } from '@/lib/captureStreak';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';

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
      <div className="flex items-center gap-3">
        <span aria-hidden className="streak-flame" data-on={current > 0} data-done={done}>
          <Flame className="h-7 w-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-display font-extrabold uppercase tracking-[0.08em] text-muted-foreground">{t('challenges.streak.label')}</p>
          <p key={current} className="streak-count font-display text-[22px] font-black leading-tight tabular-nums text-foreground">{t('challenges.streak.days', { count: current })}</p>
        </div>
        <ol aria-hidden className="flex shrink-0 gap-1.5">
          {streak.week.map((day) => (
            <li key={day.key} className="flex flex-col items-center gap-1">
              <span className={`text-[10px] font-display font-extrabold uppercase ${day.today ? 'text-foreground' : 'text-muted-foreground'}`}>{weekday.format(day.date)}</span>
              <span className="streak-day" data-done={day.done} data-today={day.today} data-future={day.future}>
                {day.done && <Check className="h-3 w-3" strokeWidth={4} />}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-2.5 text-xs leading-snug text-muted-foreground">{hint}</p>
    </>
  );
  const className = 'streak-card mission-plate quest-card-enter block w-full overflow-hidden rounded-3xl p-4 text-left';
  return done
    ? <section aria-label={t('challenges.streak.label')} className={className} data-celebrate={celebrate} onAnimationEnd={(e) => { if (e.animationName === 'streak-celebrate') setCelebrate(false); }}>{body}</section>
    : <button type="button" onClick={() => { hapticTap(); navigate('/capture'); }} className={`${className} active:scale-[0.98] transition-transform`}>{body}</button>;
}
