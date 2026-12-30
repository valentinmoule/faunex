import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { editImage, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.4.1';
import type {} from '../_shared/ai-gateway/models.d.ts';

const bodySchema = z.object({ captureId: z.string().uuid() }).strict();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'METHOD_NOT_ALLOWED' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return reply({ error: 'NOT_AUTHENTICATED' }, 401);
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: 'INVALID_BODY', fields: parsed.error.flatten() }, 400);
  const captureId = parsed.data.captureId;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: capture } = await admin.from('captures').select('id,user_id,status,image_url').eq('id',captureId).maybeSingle();
  if (!capture || capture.user_id !== user.id || capture.status !== 'approved') return reply({ error: 'NOT_OWNER' }, 403);
  const { data: active } = await admin.from('capture_card_effects').select('effect_id').eq('capture_id',captureId).eq('category','holographic').maybeSingle();
  if (!active || !['natural-depth','prism-depth'].includes(active.effect_id)) return reply({ error: 'NO_DEPTH_EFFECT' }, 403);
  const { data: proof } = await admin.from('card_effect_vouchers').select('id').eq('user_id',user.id).eq('consumed_capture_id',captureId).eq('effect_id',active.effect_id).not('consumed_at','is',null).limit(1);
  if (!proof?.length) return reply({ error: 'NO_EFFECT_PROOF' }, 403);
  // Only fetch a stored capture asset, never a user-supplied arbitrary URL.
  if (!capture.image_url.startsWith(`${url}/storage/v1/object/public/captures/`)) return reply({ error: 'UNSUPPORTED_IMAGE' }, 400);
  const { data: previous } = await admin.from('capture_effect_media').select('*').eq('capture_id',captureId).maybeSingle();
  if (previous?.status === 'ready' && previous.source_image === capture.image_url) return reply({ status: 'ready', cutout_url: previous.cutout_url });
  if (previous && ['processing','unknown'].includes(previous.status)) return reply({ status: previous.status });
  const initial = { capture_id: captureId, source_image: capture.image_url, status: 'processing', cutout_url: null };
  const lock = previous
    ? await admin.from('capture_effect_media').update(initial).eq('capture_id',captureId).in('status',['failed','ready']).select('capture_id')
    : await admin.from('capture_effect_media').insert(initial).select('capture_id');
  if (lock.error || !lock.data?.length) return reply({ status: 'processing' });
  try {
    const photo = await fetch(capture.image_url);
    if (!photo.ok) throw new Error('IMAGE_UNAVAILABLE');
    const result = await editImage({ model: 'openai/gpt-image-2.5-sunburst', image: await photo.blob(), background: 'transparent', output_format: 'png', size: 'auto', quality: 'high', n: 1,
      prompt: 'Remove only the background of this animal photograph. Keep the animal at the EXACT original position, scale, orientation and proportions on the SAME canvas, preserving its appearance, colors, fur, feathers and every visible body part. Do not recenter, crop, invent, beautify or redraw any part. All non-animal pixels must be fully transparent. No added shadows. This is a cutout layer to align over the original photograph.' });
    const encoded = result.data?.[0]?.b64_json;
    if (!encoded) throw new Error('MISSING_IMAGE');
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const path = `${user.id}/card-effects/${captureId}/${crypto.randomUUID()}.png`;
    const { error: storageError } = await admin.storage.from('captures').upload(path,bytes,{ contentType: 'image/png' });
    if (storageError) throw storageError;
    const cutout = admin.storage.from('captures').getPublicUrl(path).data.publicUrl;
    const { error: saved } = await admin.from('capture_effect_media').update({ status: 'ready', cutout_url: cutout }).eq('capture_id',captureId).eq('source_image',capture.image_url);
    if (saved) throw saved;
    return reply({ status: 'ready', cutout_url: cutout });
  } catch (error) {
    const unknown = error instanceof GatewayError && error.outcome === 'unknown';
    await admin.from('capture_effect_media').update({ status: unknown ? 'unknown' : 'failed' }).eq('capture_id',captureId);
    console.error('Card depth preparation failed', error instanceof GatewayError ? { code: error.code, outcome: error.outcome, ids: error.ids } : { code: 'PREPARATION_FAILED' });
    return reply({ status: unknown ? 'unknown' : 'failed' });
  }
});
