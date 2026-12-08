import type { TFunction } from 'i18next';
import type { YearRecap, RecapSpecies } from '@/lib/yearRecap';
import { RARITY_LABELS } from '@/data/mockData';
import { categoryLabel } from '@/lib/bestiary';

/** Un écran du récap : même modèle pour l'affichage et l'image partagée. */
export interface RecapSlide {
  id: string;
  bg: string; fg: string; accent: string;
  kicker: string;
  title?: string;
  big?: string;
  sub?: string;
  photo?: RecapSpecies | null;
  chips?: string[];
  stats?: Array<{ value: string; label: string }>;
  /** Mur de photos défilant. */
  wall?: string[];
  /** Pluie de confettis à l'apparition. */
  confetti?: boolean;
  /** Constellation des lieux de capture (points normalisés 0..1). */
  map?: Array<{ x: number; y: number }>;
}

// Palette du récap (aussi peinte au canvas) : aplats francs façon « rétrospective ».
const P = {
  forest: { bg: '#0f3d2e', fg: '#f4f1e6', accent: '#b6f36a' },
  lime: { bg: '#b6f36a', fg: '#0f2a1f', accent: '#0f3d2e' },
  cream: { bg: '#f4f1e6', fg: '#0f2a1f', accent: '#ff6a3d' },
  coral: { bg: '#ff6a3d', fg: '#1b0f0a', accent: '#fff3d6' },
  sky: { bg: '#cfe6ff', fg: '#0b1f3a', accent: '#2f6bff' },
  violet: { bg: '#2a1452', fg: '#f6ecff', accent: '#e7b6ff' },
  topo: { bg: '#163a5c', fg: '#eaf4ff', accent: '#7fe0c2' },
  gold: { bg: '#ffd84d', fg: '#2b1d00', accent: '#7a4b00' },
};

export interface PioneerItem { animal_name: string; rank: number }

export const buildSlides = (r: YearRecap, pioneers: PioneerItem[], t: TFunction, lang: string, name: (n: string) => string): RecapSlide[] => {
  const dateFmt = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
  const monthName = (m: number) => new Date(Date.UTC(2026, m - 1, 15)).toLocaleDateString(lang, { month: 'long', timeZone: 'UTC' });
  const slides: RecapSlide[] = [
    { id: 'intro', ...P.forest, kicker: t('yearRecap.intro.kicker', { year: r.year }), title: t('yearRecap.intro.title'), big: String(r.year) },
  ];
  if (r.first) slides.push({ id: 'first', ...P.cream, kicker: t('yearRecap.first.kicker', { date: dateFmt(r.first.date) }), title: t('yearRecap.first.title'), photo: r.first, sub: r.first.location || undefined });
  slides.push({ id: 'totals', ...P.lime, kicker: t('yearRecap.totals.kicker'), big: t('yearRecap.totals.species', { count: r.species }), sub: t('yearRecap.totals.photos', { count: r.photos }) });
  if (r.wall.length >= 4) slides.push({ id: 'wall', ...P.forest, kicker: t('yearRecap.wall.kicker'), title: t('yearRecap.wall.title', { count: r.photos }), wall: r.wall });
  if (r.travel) {
    const tr = r.travel;
    const stats: Array<{ value: string; label: string }> = [{ value: String(tr.places), label: t('yearRecap.travel.places', { count: tr.places }) }];
    if (tr.points.length > 1) stats.push({ value: `${tr.spanKm} km`, label: t(`yearRecap.travel.span_${tr.archetype}`) });
    slides.push({
      id: 'travel', ...P.topo, kicker: t('yearRecap.travel.kicker'), title: t(`yearRecap.travel.${tr.archetype}.title`),
      sub: tr.favorite ? t('yearRecap.travel.favorite', { place: tr.favorite.name, count: tr.favorite.photos }) : t(`yearRecap.travel.${tr.archetype}.text`),
      map: tr.points.length ? tr.points : undefined, stats,
    });
  }
  if (r.categories.length) slides.push({
    id: 'categories', ...P.sky, kicker: t('yearRecap.categories.kicker'),
    big: t('yearRecap.categories.title', { count: r.categories.length }),
    sub: t('yearRecap.categories.top', { category: categoryLabel(r.categories[0].category) }),
    chips: r.categories.slice(0, 8).map(c => `${categoryLabel(c.category)} · ${c.species}`),
  });
  if (pioneers.length) slides.push({
    id: 'pioneer', ...P.violet, kicker: t('yearRecap.pioneer.kicker'), title: t('yearRecap.pioneer.title'),
    sub: t('yearRecap.pioneer.text', { count: pioneers.length }),
    chips: pioneers.slice(0, 5).map(p => `${name(p.animal_name)} · ${t('yearRecap.pioneer.rank', { rank: p.rank })}`),
  });
  if (r.rarest) slides.push({
    id: 'rarity', ...P.gold, confetti: true, kicker: t('yearRecap.rarity.kicker'), photo: r.rarest,
    title: RARITY_LABELS[r.rarest.rarity],
    sub: r.holoSpecies > 1 ? t('yearRecap.rarity.holo', { count: r.holoSpecies - 1 }) : undefined,
  });
  if (r.busiestMonth) slides.push({
    id: 'month', ...P.coral, kicker: t('yearRecap.month.kicker'),
    title: t('yearRecap.month.title', { month: monthName(r.busiestMonth.month) }),
    big: String(r.busiestMonth.photos), sub: t('yearRecap.month.text', { count: r.busiestMonth.photos }),
  });
  slides.push({
    id: 'outro', ...P.forest, confetti: true, kicker: t('yearRecap.outro.kicker', { year: r.year }),
    stats: [
      { value: String(r.species), label: t('yearRecap.outro.species') },
      { value: String(r.photos), label: t('yearRecap.outro.photos') },
      { value: String(r.categories.length), label: t('yearRecap.outro.categories') },
    ],
    photo: r.rarest,
    sub: t('yearRecap.outro.cta', { next: r.year + 1 }),
  });
  return slides;
};
