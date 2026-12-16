import { supabase } from '@/integrations/supabase/client';

export interface CaptureComment {
  id: string;
  user_id: string;
  capture_id: string;
  content: string;
  created_at: string;
  profile?: { display_name: string | null; username: string | null; avatar_url: string | null };
}

/** Comments of one capture with their authors, in a single request. Null when the read failed. */
export async function fetchCaptureComments(captureId: string): Promise<CaptureComment[] | null> {
  const { data, error } = await supabase.rpc('capture_comments', { p_capture_id: captureId });
  if (error || !data) return null;
  return data.map(({ display_name, username, avatar_url, ...comment }) => ({
    ...comment,
    profile: { display_name, username, avatar_url },
  }));
}
