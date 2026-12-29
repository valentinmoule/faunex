/** Série de jours consécutifs avec au moins une capture validée ou une étape d'Académie terminée, en jours locaux de l'appareil (comme le carnet). */
export interface CaptureStreak {
  /** Jours consécutifs jusqu'à aujourd'hui, ou jusqu'à hier tant qu'aujourd'hui peut encore la prolonger. */
  current: number;
  todayDone: boolean;
  /** Lundi → dimanche de la semaine en cours. */
  week: { key: string; date: Date; done: boolean; today: boolean; future: boolean }[];
}

export const streakDayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function captureStreak(dates: (string | Date)[], now = new Date()): CaptureStreak {
  const days = new Set(dates.map((d) => streakDayKey(new Date(d))));
  const at = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const todayDone = days.has(streakDayKey(now));
  let current = 0;
  for (let i = todayDone ? 0 : -1; days.has(streakDayKey(at(i))); i--) current++;
  const monday = -((now.getDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = at(monday + i);
    const key = streakDayKey(date);
    return { key, date, done: days.has(key), today: monday + i === 0, future: monday + i > 0 };
  });
  return { current, todayDone, week };
}
