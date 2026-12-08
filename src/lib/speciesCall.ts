// Animal calls (all taxa): xeno-canto studio-grade recordings (via GBIF),
// then sound archives on GBIF, Wikimedia Commons, then iNaturalist phone
// recordings as a last resort. Free, no key, no AI.
// Only Creative Commons / public-domain sounds with a known author are used;
// the most open licence and lightest playable format win.
export interface SpeciesCall { url: string; attribution: string }

interface Candidate { url: string; author: string; license: string; format: string; attribution?: string }

const cache = new Map<string, Promise<SpeciesCall | null>>();

// Lower is better: CC0 / public domain, then BY, BY-SA, then non-commercial.
export function licenseRank(license: string): number {
  const l = license.toLowerCase().replace(/https?:\/\/creativecommons\.org\/(licenses|publicdomain)\//, '').replace(/[/_ ]+/g, '-');
  if (/cc0|zero|pdm|public-?domain|mark/.test(l)) return 0;
  if (/nd/.test(l)) return 99; // no-derivatives / unknown variants: still usable last
  if (/^cc-?by-?(\d|$)|^by-?(\d|$)/.test(l)) return 1;
  if (/^cc-?by-?sa|^by-?sa/.test(l)) return 2;
  if (/nc-?sa/.test(l)) return 4;
  if (/nc/.test(l)) return 3;
  return 99;
}
const formatRank = (f: string) => (/mp3|mpeg/i.test(f) ? 0 : /m4a|mp4|aac/i.test(f) ? 1 : /ogg|opus/i.test(f) ? 2 : 3);

export function pickBest(cands: Candidate[]): Candidate | null {
  const ok = cands.filter((c) => c.url.startsWith('https://') && c.author.trim() && licenseRank(c.license) < 99);
  const heavy = (c: Candidate) => (formatRank(`${c.format} ${c.url}`) === 3 ? 1 : 0); // WAV etc. last
  ok.sort((a, b) => heavy(a) - heavy(b) || licenseRank(a.license) - licenseRank(b.license) || formatRank(`${a.format} ${a.url}`) - formatRank(`${b.format} ${b.url}`));
  return ok[0] ?? null;
}

// "Chant" only fits animals that actually sing: birds, stridulating insects,
// frogs and toads. Mammals have cries, everything else just has sounds.
const SONG_GROUPS = new Set(['oiseaux', 'insectes', 'amphibiens']);
const CRY_GROUPS = new Set(['mammiferes']);

export function callLabelKey(category?: string): 'labelSong' | 'labelCries' | 'labelSounds' {
  const group = (category ?? '')
    .replace(/\s*\(monde\)\s*/i, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (SONG_GROUPS.has(group)) return 'labelSong';
  if (CRY_GROUPS.has(group)) return 'labelCries';
  return 'labelSounds';
}

type INatSound = { file_url?: string; attribution?: string; license_code?: string; file_content_type?: string };
type INatObs = { sounds?: INatSound[]; user?: { name?: string; login?: string } };

async function inat(name: string, quality: string): Promise<Candidate[]> {
  const params = new URLSearchParams({
    taxon_name: name, sounds: 'true', quality_grade: quality,
    sound_license: 'cc0,cc-by,cc-by-sa,cc-by-nc,cc-by-nc-sa',
    order_by: 'votes', per_page: '30',
  });
  const r = await fetch(`https://api.inaturalist.org/v1/observations?${params}`);
  if (!r.ok) throw new Error('inat');
  const d = await r.json();
  return (d?.results ?? []).flatMap((o: INatObs) => (o.sounds ?? []).map((s) => ({
    url: s.file_url ?? '',
    author: o.user?.name || o.user?.login || s.attribution || '',
    license: s.license_code ?? '',
    format: s.file_content_type ?? '',
    attribution: s.attribution,
  })));
}

// Xeno-canto collections published on GBIF: birds, frogs, orthoptera, bats.
const XENO_CANTO_DATASETS = [
  'b1047888-ae52-4179-9dd5-5448ea342a24',
  'bcf8d1fc-6bf0-4f57-9076-7d9ae2828ec2',
  'ecce3417-d4fd-4fab-9009-09ad3f3f62b3',
  '6bd8ad26-218d-4657-8549-c30d69356664',
];

type GbifMedia = { type?: string; format?: string; identifier?: string; creator?: string; rightsHolder?: string; license?: string };
async function gbif(name: string, datasets: string[] = []): Promise<Candidate[]> {
  const params = new URLSearchParams({ scientificName: name, mediaType: 'Sound', limit: '50' });
  datasets.forEach((k) => params.append('datasetKey', k));
  const r = await fetch(`https://api.gbif.org/v1/occurrence/search?${params}`);
  if (!r.ok) throw new Error('gbif');
  const d = await r.json();
  return (d?.results ?? []).flatMap((o: { media?: GbifMedia[]; recordedBy?: string; publisher?: string }) => (o.media ?? [])
    .filter((m) => m.type === 'Sound' || /^audio\//.test(m.format ?? ''))
    .map((m) => ({
      url: m.identifier ?? '',
      author: m.creator || m.rightsHolder || o.recordedBy || '',
      license: m.license ?? '',
      format: m.format ?? '',
    })));
}

const stripHtml = (v: string) => v.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

type CommonsPage = { title?: string; imageinfo?: { url?: string; mime?: string; extmetadata?: Record<string, { value?: string }> }[] };
// Only files whose title names the binomial: plain searches return word pronunciations.
export function commonsCandidates(name: string, pages: CommonsPage[]): Candidate[] {
  const needle = name.toLowerCase();
  return pages.filter((p) => (p.title ?? '').toLowerCase().includes(needle)).flatMap((p) => (p.imageinfo ?? []).map((i) => ({
    url: i.url ?? '',
    author: stripHtml(i.extmetadata?.Artist?.value ?? ''),
    license: (i.extmetadata?.LicenseShortName?.value ?? '').replace(/^public domain$/i, 'pdm'),
    format: i.mime ?? '',
  })));
}
async function commons(name: string): Promise<Candidate[]> {
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'search',
    gsrsearch: `"${name}" filetype:audio`, gsrnamespace: '6', gsrlimit: '20',
    prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName',
  });
  const r = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
  if (!r.ok) throw new Error('commons');
  const d = await r.json();
  return commonsCandidates(name, Object.values(d?.query?.pages ?? {}) as CommonsPage[]);
}

// Wikidata "audio" (P51) on the taxon item: one curated, representative clip,
// the best source for mammals whose Commons titles rarely name the binomial.
export function wikidataAudioTitles(bindings: { a?: { value?: string } }[]): string[] {
  return bindings.map((b) => decodeURIComponent((b.a?.value ?? '').split('/').pop() ?? '').replace(/_/g, ' ')).filter(Boolean).map((t) => `File:${t}`);
}
async function wikidataAudio(name: string): Promise<Candidate[]> {
  const q = `SELECT ?a WHERE { ?i wdt:P225 ${JSON.stringify(name)}; wdt:P51 ?a } LIMIT 5`;
  const r = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('wikidata');
  const titles = wikidataAudioTitles((await r.json())?.results?.bindings ?? []);
  if (!titles.length) return [];
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', titles: titles.join('|'),
    prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName',
  });
  const c = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
  if (!c.ok) throw new Error('commons');
  const pages = Object.values((await c.json())?.query?.pages ?? {}) as CommonsPage[];
  return pages.flatMap((p) => (p.imageinfo ?? []).map((i) => ({
    url: i.url ?? '',
    author: stripHtml(i.extmetadata?.Artist?.value ?? '') || 'Wikimedia Commons',
    license: (i.extmetadata?.LicenseShortName?.value ?? '').replace(/^public domain$/i, 'pdm'),
    format: i.mime ?? '',
  })));
}

const label = (c: Candidate) => (licenseRank(c.license) === 0 ? `${c.author} · CC0` : c.attribution || `© ${c.author}`);

export function fetchSpeciesCall(scientificName: string, category?: string): Promise<SpeciesCall | null> {
  const name = scientificName.trim();
  const mammal = callLabelKey(category) === 'labelCries';
  const key = `${mammal ? 'm:' : ''}${name.toLowerCase()}`;
  if (!name) return Promise.resolve(null);
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      // Studio-grade xeno-canto first, then curated Commons clips, then verified
      // iNaturalist, then any GBIF sound, then any iNaturalist observation.
      // Mammals: the curated Wikidata clip first (xeno-canto barely covers them).
      const steps = [
        ...(mammal ? [() => wikidataAudio(name)] : []),
        () => gbif(name, XENO_CANTO_DATASETS), () => commons(name),
        ...(mammal ? [] : [() => wikidataAudio(name)]),
        () => inat(name, 'research'),
        () => gbif(name), () => inat(name, 'research,needs_id'),
      ];
      let failures = 0;
      for (const step of steps) {
        try {
          const best = pickBest(await step());
          if (best) return { url: best.url, attribution: label(best) };
        } catch { failures++; }
      }
      if (failures === steps.length) cache.delete(key); // offline: retry later
      return null;
    })());
  }
  return cache.get(key)!;
}
