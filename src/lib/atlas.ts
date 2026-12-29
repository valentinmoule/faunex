import { supabase } from '@/integrations/supabase/client';

/**
 * Inventaire des observations sauvages : ce qu'une capture y apporte.
 * Le guide local (`localGuide.ts`) lit ce même inventaire, toujours calculé en base.
 */

export interface AtlasImpact {
  eligible: boolean;
  reason?: string;
  place?: string | null;
  first_ever?: boolean;
  first_this_month?: boolean;
  other_observers?: number;
}

/** Message d'impact d'une capture : la phrase la plus forte qui soit vraie, sinon rien. */
export const atlasImpactKey = (impact: AtlasImpact | null): 'firstEver' | 'firstThisMonth' | 'confirmed' | null => {
  if (!impact?.eligible) return null;
  if (impact.first_ever) return 'firstEver';
  if (impact.first_this_month) return 'firstThisMonth';
  return 'confirmed';
};

export const fetchAtlasImpact = async (captureId: string): Promise<AtlasImpact | null> => {
  const { data, error } = await supabase.rpc('atlas_capture_impact', { p_capture_id: captureId });
  if (error) return null;
  return (data as unknown as AtlasImpact | null) ?? null;
};
