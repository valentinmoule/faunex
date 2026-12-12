import { createClient } from 'npm:@supabase/supabase-js@2'

/**
 * Secret partagé avec les tâches planifiées de la base. Il vit dans le coffre
 * de la base (jamais dans le code ni les migrations) et n'est lisible que par
 * le rôle service, via `internal_cron_secret()`.
 */
let cached: Promise<string | null> | null = null

export function loadCronSecret(): Promise<string | null> {
  if (cached) return cached
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return Promise.resolve(null)
  cached = createClient(url, key).rpc('internal_cron_secret').then(({ data, error }) => {
    if (error || typeof data !== 'string' || data.length < 32) { cached = null; return null }
    return data
  })
  return cached
}
