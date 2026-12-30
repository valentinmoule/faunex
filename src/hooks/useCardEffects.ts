import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CardEffectSelection } from '@/lib/cardEffects';
import { useAuth } from '@/contexts/AuthContext';

export function useCardEffects(captureId?: string, enabled = true) {
  const { session } = useAuth();
  return useQuery({ queryKey: ['card-effects', captureId, session?.user.id], enabled: enabled && !!session && !!captureId && !captureId.startsWith('uncaptured-'), staleTime: 30_000,
    queryFn: async () => {
      const [effects, media] = await Promise.all([
        supabase.from('capture_card_effects').select('category,effect_id').eq('capture_id',captureId!),
        supabase.from('capture_effect_media').select('cutout_url,status,source_image').eq('capture_id',captureId!).maybeSingle(),
      ]);
      if (effects.error) throw effects.error;
      if (media.error) throw media.error;
      return { effects: Object.fromEntries((effects.data ?? []).map(e => [e.category,e.effect_id])) as CardEffectSelection, media: media.data };
    },
  });
}
