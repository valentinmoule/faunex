import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { loadCronSecret } from '../_shared/cronSecret.ts'
import { sendNativePush } from '../_shared/native-push.ts'
import { isTrustedWebPushEndpoint } from '../_shared/web-push-endpoint.ts'
import { parisDate, seasonPushDay, seasonPushMessage } from './plan.ts'
import type { SeasonZone } from './seasonJournal.ts'

/**
 * Notification mensuelle du Journal des saisons (natif + navigateur).
 * - Tâche planifiée : n'envoie que le jour choisi pour le mois, une seule fois par mois.
 * - Admin : `dry_run` compte les destinataires sans rien envoyer, `to_self` envoie un aperçu au seul appelant.
 */
const Body = z.object({ dry_run: z.boolean().optional(), to_self: z.boolean().optional(), trigger: z.string().max(20).optional() })
type Recipient = { user_id: string; locale: string | null; zone: SeasonZone | null }
type Caller = { kind: 'job' } | { kind: 'admin'; userId: string }

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

async function identify(req: Request, admin: any): Promise<Caller | null> {
  const authHeader = req.headers.get('Authorization')
  const expected = await loadCronSecret()
  if (expected && req.headers.get('x-cron-secret') === expected) return { kind: 'job' }
  if (!authHeader?.startsWith('Bearer ')) return null
  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } })
  const { data, error } = await anon.auth.getClaims(authHeader.replace('Bearer ', ''))
  const userId = data?.claims?.sub
  if (error || !userId) return null
  const { data: role } = await admin.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').maybeSingle()
  return role ? { kind: 'admin', userId } : null
}

async function sendWeb(admin: any, userId: string, payload: { title: string; body: string; url: string; tag: string }) {
  const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', userId)
  let success = 0
  for (const sub of subs ?? []) {
    if (!isTrustedWebPushEndpoint(sub.endpoint)) continue
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload))
      success++
    } catch (e: any) {
      if (e?.statusCode === 410 || e?.statusCode === 404) await admin.from('push_subscriptions').delete().eq('id', sub.id)
      else console.error('season push web error', e?.statusCode)
    }
  }
  return success
}

async function sendTo(admin: any, recipient: Recipient, now: Date, tag: string) {
  const payload = { ...seasonPushMessage(now, recipient.locale, recipient.zone), url: '/home', tag }
  const [native, web] = await Promise.all([
    sendNativePush(admin, recipient.user_id, payload).catch(() => { console.error('season push native failed'); return null }),
    sendWeb(admin, recipient.user_id, payload).catch(() => 0),
  ])
  return ((native as { success?: number } | null)?.success ?? 0) + web
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const caller = await identify(req, admin)
    if (!caller) return json({ error: 'Unauthorized' }, 401)
    const parsed = Body.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400)
    const { dry_run: dryRun, to_self: toSelf } = parsed.data

    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:hello@faunex.fr', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

    const now = new Date()
    const today = parisDate(now)
    const day = seasonPushDay(today.year, today.month)
    const monthKey = `${today.year}-${String(today.month + 1).padStart(2, '0')}`

    if (toSelf) {
      if (caller.kind !== 'admin') return json({ error: 'Forbidden' }, 403)
      const { data: profile } = await admin.from('profiles').select('locale, season_zone').eq('user_id', caller.userId).maybeSingle()
      const me: Recipient = { user_id: caller.userId, locale: profile?.locale ?? null, zone: profile?.season_zone ?? null }
      const delivered = await sendTo(admin, me, now, `season-journal-preview-${now.getTime()}`)
      return json({ ok: true, preview: seasonPushMessage(now, me.locale, me.zone), delivered })
    }

    const { data: list, error: listError } = await admin.rpc('season_push_recipients')
    if (listError) throw new Error('Recipient lookup failed')
    const recipients = (list ?? []) as Recipient[]

    if (dryRun) {
      const zones: Record<string, number> = {}
      for (const r of recipients) zones[r.zone ?? 'unknown'] = (zones[r.zone ?? 'unknown'] ?? 0) + 1
      return json({
        ok: true, today, send_day: day, due: day === today.day, recipients: recipients.length, zones,
        samples: { fr_europe: seasonPushMessage(now, 'fr', 'europe'), fr_unknown: seasonPushMessage(now, 'fr', null), en_south: seasonPushMessage(now, 'en', 'south') },
      })
    }

    if (day !== today.day) return json({ ok: true, skipped: 'not_today', send_day: day })
    // Garde-fou : une seule ligne par mois ; un second passage ne renvoie rien.
    const { error: claimError } = await admin.from('season_push_runs').insert({ month: `${monthKey}-01`, recipients: recipients.length })
    if (claimError) {
      if (claimError.code === '23505') return json({ ok: true, skipped: 'already_sent' })
      throw new Error('Monthly claim failed')
    }

    let delivered = 0
    const tag = `season-journal-${monthKey}`
    for (let i = 0; i < recipients.length; i += 20) {
      const results = await Promise.all(recipients.slice(i, i + 20).map((r) => sendTo(admin, r, now, tag).catch(() => 0)))
      delivered += results.reduce((a, b) => a + b, 0)
    }
    await admin.from('season_push_runs').update({ delivered }).eq('month', `${monthKey}-01`)
    return json({ ok: true, recipients: recipients.length, delivered })
  } catch (e) {
    console.error('season push fatal', e instanceof Error ? e.message : 'unknown')
    return json({ error: 'Season push failed' }, 500)
  }
})
