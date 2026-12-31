import { supabase } from '@/integrations/supabase/client';
import { dataUrlToBytes } from '@/lib/imageProcessing';
import { publishCaptureImageUpdate } from '@/lib/captureImageUpdates';
import { isAuthRejection, noRowWrittenError } from '@/lib/captureSession';

/** Uploads a cropped photo for an owned capture and points the capture at it. Returns the new URL. */
export async function saveCroppedCaptureImage(captureId: string, dataUrl: string): Promise<string | null> {
  const attempt = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('JWT missing');
    const path = `${user.id}/${crypto.randomUUID()}.jpg`;
    const { error: upErr } = await supabase.storage
      .from('captures')
      .upload(path, new Blob([dataUrlToBytes(dataUrl) as BlobPart], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
    if (upErr) throw upErr;
    const url = supabase.storage.from('captures').getPublicUrl(path).data.publicUrl;
    const { data: updated, error } = await supabase
      .from('captures')
      .update({ image_url: url, subject_bbox: null })
      .eq('id', captureId)
      .eq('user_id', user.id)
      .select('id');
    if (error) throw error;
    // Sans session valide, rien n'est modifié et aucune erreur ne remonte :
    // le recadrage semblait réussi puis disparaissait au rechargement.
    if (!updated?.length) throw noRowWrittenError();
    publishCaptureImageUpdate({ captureId, userId: user.id, imageUrl: url });
    return url;
  };
  try {
    return await attempt();
  } catch (err) {
    if (!isAuthRejection(err)) return null;
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data?.session) return null;
    return attempt().catch(() => null);
  }
}
