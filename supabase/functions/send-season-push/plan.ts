import { seasonMomentFor, type Season, type SeasonZone } from './seasonJournal.ts'
import { SEASON_TEXTS } from './texts.ts'

export type SeasonPushMessage = { title: string; body: string }

/**
 * Jour d'envoi du mois (heure de Paris) : une seule notification par mois, tantôt en début de mois
 * (1, 2 ou 3), tantôt au milieu (15, 16 ou 17). Aucun envoi tant que « Mon année avec Faunex »
 * remplace le journal (1er décembre → 15 janvier) : décembre est sauté, janvier part le 16 ou le 17.
 * `month` : 0 = janvier.
 */
export const seasonPushDay = (year: number, month: number): number | null => {
  if (month === 11) return null
  const offset = (year * 7 + month * 5 + Math.floor((month * month) / 3)) % 3
  if (month === 0) return 16 + (offset % 2)
  return ((year + month) % 2 === 0 ? 1 : 15) + offset
}

/** Date du jour à Paris. */
export const parisDate = (date: Date): { year: number; month: number; day: number } => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date)
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { year: read('year'), month: read('month') - 1, day: read('day') }
}

const SEASON_EMOJI: Record<Season, string> = { winter: '❄️', spring: '🌸', summer: '☀️', autumn: '🍂' }
const CALL = {
  fr: 'Ouvre ton Journal des saisons pour savoir où regarder 👀',
  en: 'Open your Seasons journal to see where to look 👀',
}
const MAX_LEAD = 150

/**
 * Texte de la notification : le titre du moment affiché dans l'app à cette date, sa première phrase
 * et une invitation à ouvrir le journal. Zone inconnue (app jamais rouverte) = moments généraux.
 */
export const seasonPushMessage = (date: Date, locale: string | null | undefined, zone: SeasonZone | null | undefined): SeasonPushMessage => {
  const lang = locale === 'en' ? 'en' : 'fr'
  const moment = seasonMomentFor(date, zone ?? 'north')
  const text = SEASON_TEXTS[lang][moment.set][moment.contentIndex]
  const lead = text.body.match(/^.+?[.!?…](?=\s|$)/)?.[0] ?? ''
  return {
    title: `${SEASON_EMOJI[moment.season]} ${text.title}`,
    body: lead && lead.length <= MAX_LEAD ? `${lead} ${CALL[lang]}` : CALL[lang],
  }
}
