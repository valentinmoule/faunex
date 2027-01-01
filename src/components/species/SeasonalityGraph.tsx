import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FieldSection } from './FieldNotes';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { loadSeasonality, seasonalCurve, seasonPlace } from '@/lib/speciesSeasonality';

const COUNTRIES = 'FR BE CH LU DE NL GB IE ES PT IT AT DK SE NO FI IS PL CZ SK HU RO BG GR HR SI EE LV LT UA US CA MX BR AR CL AU NZ JP CN IN ZA MA DZ TN RE'.split(' ');

export default function SeasonalityGraph({ scientificName }: { scientificName?: string }) {
  const { t, i18n } = useTranslation();
  const id = useId().replace(/:/g, '');
  const [chosenCountry, setChosenCountry] = useState<string>();
  const { data: place } = useQuery({ queryKey: ['season-place'], queryFn: seasonPlace, staleTime: 5 * 60 * 1000, retry: false, enabled: Boolean(scientificName) });
  const effectivePlace = chosenCountry ? { country: chosenCountry } : place;
  const { data } = useQuery({
    queryKey: ['species-seasonality', scientificName, effectivePlace?.lat, effectivePlace?.lng, effectivePlace?.country],
    queryFn: ({ signal }) => loadSeasonality(scientificName!, effectivePlace!, signal),
    enabled: Boolean(scientificName && effectivePlace), staleTime: 24 * 60 * 60 * 1000, retry: false,
  });
  if (!data) return null;
  const locale = i18n.language.startsWith('en') ? 'en' : 'fr';
  const names = new Intl.DisplayNames([locale], { type: 'region' });
  const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(2020, i, 1)).replace(/\.$/, ''));
  const { path, area, points } = seasonalCurve(data.months);
  const peak = data.months.indexOf(Math.max(...data.months));
  const today = new Date().getMonth();
  const country = data.country;
  return (
    <FieldSection title={t('capture.detail.seasonality.title')}>
      <figure aria-label={t('capture.detail.seasonality.title')}>
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{data.scope === 'local' ? t('capture.detail.seasonality.nearby') : t('capture.detail.seasonality.country', { country: country ? names.of(country) : '' })}</span>
          {country && <Select value={country} onValueChange={setChosenCountry}>
            <SelectTrigger aria-label={t('capture.detail.seasonality.chooseCountry')} className="h-8 w-auto gap-1 border-0 bg-transparent px-1 text-[11px] shadow-none"><SelectValue /></SelectTrigger>
            <SelectContent>{Array.from(new Set([...COUNTRIES, country])).sort((a, b) => (names.of(a) || a).localeCompare(names.of(b) || b)).map(code => <SelectItem key={code} value={code}>{names.of(code) || code}</SelectItem>)}</SelectContent>
          </Select>}
        </div>
        <svg viewBox="0 0 332 180" className="block w-full overflow-visible" role="img" aria-label={t('capture.detail.seasonality.chartLabel', { month: months[peak] })}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--amber))" stopOpacity="0.24" /><stop offset="100%" stopColor="hsl(var(--amber))" stopOpacity="0" /></linearGradient></defs>
          <path d={area} fill={`url(#${id})`} />
          <path d={path} fill="none" stroke="hsl(var(--amber))" strokeWidth="3" strokeLinecap="round" />
          <circle cx={points[peak].x} cy={points[peak].y} r="4" fill="hsl(var(--amber))" stroke="hsl(var(--background))" strokeWidth="2" />
          <text x={points[peak].x} y={points[peak].y - 11} textAnchor={peak === 0 ? 'start' : peak === 11 ? 'end' : 'middle'} fontSize="11" fontWeight="600" fill="hsl(var(--foreground))">{months[peak]}</text>
          <line x1={points[today].x} x2={points[today].x} y1="20" y2="152" stroke="hsl(var(--muted-foreground))" strokeOpacity="0.35" strokeDasharray="3 4" />
          <text x={points[today].x} y="4" textAnchor={today < 2 ? 'start' : today > 9 ? 'end' : 'middle'} fontSize="10" fill="hsl(var(--muted-foreground))">{t('capture.detail.seasonality.today')}</text>
          {months.map((month, i) => <text key={i} x={points[i].x} y="174" textAnchor="middle" fontSize="10" fill="hsl(var(--muted-foreground))">{month}</text>)}
        </svg>
        <figcaption className="mt-1 flex flex-wrap justify-between gap-x-2 text-[10px] leading-relaxed text-muted-foreground">
          <span>{t('capture.detail.seasonality.source', { count: data.total, from: data.firstYear, to: data.lastYear })}</span>
          <span>{t('capture.detail.seasonality.frequency')}</span>
        </figcaption>
      </figure>
    </FieldSection>
  );
}
