/**
 * Atlas vivant : présence sauvage des nouvelles espèces.
 *
 * Pour chaque fiche du Bestiaire sans donnée de présence, demande à GBIF les pays
 * où l'espèce compte assez d'observations de terrain, puis reclasse ses captures.
 * Appelé une fois par jour par la base (secret des tâches planifiées).
 */
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { loadCronSecret } from '../_shared/cronSecret.ts'

const UA = 'faunex-atlas/1.0 (https://faunex.fr)'
/** Sous ce nombre d'observations de terrain dans un pays, l'espèce n'y est pas tenue pour sauvage. */
const MIN_OBSERVATIONS = 30
const BATCH = 40

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

async function countriesFor(scientificName: string): Promise<string[] | null> {
  const params = new URLSearchParams({
    scientificName, occurrenceStatus: 'PRESENT', hasGeospatialIssue: 'false',
    year: `2000,${new Date().getUTCFullYear()}`, limit: '0', facet: 'country', facetLimit: '300',
  })
  for (const basis of ['HUMAN_OBSERVATION', 'OBSERVATION', 'MACHINE_OBSERVATION']) params.append('basisOfRecord', basis)
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://api.gbif.org/v1/occurrence/search?${params}`, { headers: { 'User-Agent': UA } })
      if (res.ok) {
        const body = await res.json()
        const counts: { name: string; count: number }[] = body?.facets?.[0]?.counts ?? []
        return counts.filter((c) => c.count >= MIN_OBSERVATIONS && /^[A-Z]{2}$/.test(c.name)).map((c) => c.name).sort()
      }
    } catch (_) { /* réessai */ }
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
  }
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const expected = await loadCronSecret()
  if (!expected || req.headers.get('x-cron-secret') !== expected) return json({ error: 'Unauthorized' }, 401)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: missing, error } = await admin.rpc('atlas_missing_species', { p_limit: BATCH })
  if (error) return json({ error: error.message }, 500)

  const done: string[] = []
  for (const row of (missing ?? []) as { scientific_key: string }[]) {
    const countries = await countriesFor(row.scientific_key)
    if (!countries) continue
    const { error: saveError } = await admin.from('atlas_species_presence')
      .upsert({ scientific_key: row.scientific_key, countries, checked_at: new Date().toISOString() })
    if (!saveError) done.push(row.scientific_key)
  }
  let resynced = 0
  if (done.length) {
    const { data } = await admin.rpc('atlas_resync_species', { p_keys: done })
    resynced = Number(data ?? 0)
  }
  return json({ checked: done.length, resynced })
})
