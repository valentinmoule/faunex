import { supabase } from '@/integrations/supabase/client';
export async function requestCaptureCorrection(captureId: string, name: string, scientificName: string, note: string, location?: string, observationContext?: 'wild' | 'captive') {
  if (location !== undefined || observationContext !== undefined) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('unauthenticated');
    const { data: updated, error: locationError } = await supabase.from('captures')
      .update({
        ...(location !== undefined ? { location: location.trim() || null, latitude: null, longitude: null } : {}),
        ...(observationContext !== undefined ? { observation_context: observationContext } : {}),
      })
      .eq('id', captureId).eq('user_id', session.user.id).select('id').single();
    if (locationError) throw locationError;
    if (!updated) throw new Error('LOCATION_NOT_SAVED');
  }
  const { data, error } = await supabase.rpc('request_capture_correction', {
    p_capture: captureId, p_name: name.trim(), p_scientific: scientificName.trim() || undefined, p_note: note.trim() || undefined,
  });
  if (error) throw error;
  return (data as { success?: boolean; reason?: string; remaining?: number } | null) ?? { reason: 'submission_error' };
}
