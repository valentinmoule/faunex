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
  categories?: Array<{ category: string; label: string; count: number }>;
  pioneers?: Array<{ label: string; rank: number }>;
  stats?: Array<{ value: string; label: string }>;
  /** Mur de photos défilant. */
  wall?: string[];
  /** Pluie de confettis à l'apparition. */
  confetti?: boolean;
}

// Semantic tokens also resolved by the canvas exporter.
const palette = (tone: string) => ({ bg: `var(--recap-${tone}-bg)`, fg: `var(--recap-${tone}-fg)`, accent: `var(--recap-${tone}-accent)` });
const P = Object.fromEntries(['forest', 'lime', 'cream', 'coral', 'sky', 'violet', 'gold'].map(tone => [tone, palette(tone)]));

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
  if (r.categories.length) slides.push({
    id: 'categories', ...P.sky, kicker: t('yearRecap.categories.kicker'),
    big: t('yearRecap.categories.title', { count: r.categories.length }),
    sub: t('yearRecap.categories.top', { category: categoryLabel(r.categories[0].category) }),
    categories: r.categories.slice(0, 8).map(c => ({ category: c.category, label: categoryLabel(c.category), count: c.species })),
  });
  if (pioneers.length) slides.push({
    id: 'pioneer', ...P.violet, kicker: t('yearRecap.pioneer.kicker'), title: t('yearRecap.pioneer.title'),
    sub: t('yearRecap.pioneer.text', { count: pioneers.length }),
    pioneers: pioneers.slice(0, 5).map(p => ({ label: name(p.animal_name), rank: p.rank })),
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
