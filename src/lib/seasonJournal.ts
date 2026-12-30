/** Journal des saisons : deux moments par mois (du 1er au 15, puis du 16 à la fin), à l'heure de Paris. */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
/** Europe : moments rédigés sur sa faune ; ailleurs : moments valables en zone tempérée, décalés de six mois au sud. */
export type SeasonZone = 'europe' | 'north' | 'south';
export interface SeasonMoment {
  /** Quinzaine du calendrier : 0 = début janvier … 23 = fin décembre. */
  index: number;
  /** 0 = janvier. */
  month: number;
  half: 'early' | 'late';
  season: Season;
  zone: SeasonZone;
  /** Liste de textes à lire dans les traductions. */
  set: 'moments' | 'world';
  /** Rang du texte dans cette liste. */
  contentIndex: number;
}

export const SEASON_MOMENT_COUNT = 24;

/**
 * Le journal laisse la place à « Mon année avec Faunex » tant que cette carte est affichée
 * (1er décembre → 15 janvier, explorateur ayant au moins une espèce dans l'année).
 * `recapSpecies` : undefined tant que le récap charge (on attend, pour ne pas faire clignoter la carte),
 * null si le récap n'a pas pu être lu.
 */
export const seasonJournalVisible = (recapYear: number | null, recapSpecies: number | null | undefined): boolean => {
  if (recapYear === null) return true;
  if (recapSpecies === undefined) return false;
  return !recapSpecies;
};

const SEASONS: Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];

const EUROPE_EXTRA = new Set(['Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Faroe', 'Atlantic/Reykjavik', 'Africa/Ceuta', 'Asia/Nicosia']);
const SOUTH_PREFIXES = ['Australia/', 'Antarctica/', 'America/Argentina/'];
const SOUTH_ZONES = new Set([
  'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Fiji', 'Pacific/Noumea', 'Pacific/Tongatapu', 'Pacific/Apia', 'Pacific/Pago_Pago',
  'Pacific/Rarotonga', 'Pacific/Tahiti', 'Pacific/Port_Moresby', 'Pacific/Guadalcanal', 'Pacific/Efate', 'Pacific/Norfolk', 'Pacific/Easter',
  'Pacific/Niue', 'Pacific/Wallis', 'Pacific/Funafuti', 'Pacific/Fakaofo', 'Pacific/Gambier', 'Pacific/Marquesas', 'Pacific/Pitcairn',
  'America/Buenos_Aires', 'America/Cordoba', 'America/Catamarca', 'America/Jujuy', 'America/Mendoza', 'America/Rosario',
  'America/Sao_Paulo', 'America/Santiago', 'America/Punta_Arenas', 'America/Montevideo', 'America/Asuncion', 'America/La_Paz', 'America/Lima',
  'America/Bahia', 'America/Recife', 'America/Maceio', 'America/Fortaleza', 'America/Belem', 'America/Manaus', 'America/Cuiaba',
  'America/Campo_Grande', 'America/Porto_Velho', 'America/Rio_Branco', 'America/Araguaina', 'America/Noronha', 'America/Santarem', 'America/Guayaquil',
  'Africa/Johannesburg', 'Africa/Maputo', 'Africa/Harare', 'Africa/Windhoek', 'Africa/Gaborone', 'Africa/Lusaka', 'Africa/Maseru', 'Africa/Mbabane',
  'Africa/Blantyre', 'Africa/Luanda', 'Africa/Lubumbashi', 'Africa/Dar_es_Salaam', 'Africa/Kinshasa', 'Africa/Brazzaville', 'Africa/Bujumbura', 'Africa/Kigali',
  'Indian/Reunion', 'Indian/Mauritius', 'Indian/Antananarivo', 'Indian/Mayotte', 'Indian/Comoro', 'Indian/Kerguelen', 'Indian/Mahe',
  'Atlantic/Stanley', 'Atlantic/St_Helena', 'Atlantic/South_Georgia',
  'Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'Asia/Dili',
]);

/** Zone déduite du fuseau horaire de l'appareil, sans géolocalisation ; fuseau inconnu = Europe. */
export const seasonZoneFor = (timeZone?: string | null): SeasonZone => {
  if (!timeZone || !timeZone.includes('/') || timeZone.startsWith('Etc/')) return 'europe';
  if (timeZone.startsWith('Europe/') || EUROPE_EXTRA.has(timeZone)) return 'europe';
  if (SOUTH_ZONES.has(timeZone) || SOUTH_PREFIXES.some((p) => timeZone.startsWith(p))) return 'south';
  return 'north';
};

export const deviceSeasonZone = (): SeasonZone => {
  try { return seasonZoneFor(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return 'europe'; }
};

export const seasonMomentFor = (date: Date, zone: SeasonZone = 'europe'): SeasonMoment => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === 'month')?.value) - 1;
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const late = day > 15;
  const index = month * 2 + (late ? 1 : 0);
  const south = zone === 'south';
  return {
    index, month, half: late ? 'late' : 'early', zone,
    season: SEASONS[south ? (month + 6) % 12 : month],
    set: zone === 'europe' ? 'moments' : 'world',
    contentIndex: south ? (index + SEASON_MOMENT_COUNT / 2) % SEASON_MOMENT_COUNT : index,
  };
};
