/** Journal des saisons : deux moments par mois (du 1er au 15, puis du 16 à la fin), à l'heure de Paris. */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export interface SeasonMoment {
  /** 0 = début janvier … 23 = fin décembre. */
  index: number;
  /** 0 = janvier. */
  month: number;
  half: 'early' | 'late';
  season: Season;
}

export const SEASON_MOMENT_COUNT = 24;

const SEASONS: Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];

export const seasonMomentFor = (date: Date): SeasonMoment => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === 'month')?.value) - 1;
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const late = day > 15;
  return { index: month * 2 + (late ? 1 : 0), month, half: late ? 'late' : 'early', season: SEASONS[month] };
};
