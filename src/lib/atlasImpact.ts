import { toast } from 'sonner';
import i18n from '@/i18n';
import { atlasImpactKey, fetchAtlasImpact } from '@/lib/atlas';

/**
 * Après une capture validée : dit ce qu'elle apporte à l'atlas de sa commune.
 * Reste silencieux pour tout ce qui est hors atlas (zoo, domestique, sans lieu, en modération).
 */
export const announceAtlasImpact = async (captureId: string, speciesLabel: string): Promise<void> => {
  const impact = await fetchAtlasImpact(captureId);
  const key = atlasImpactKey(impact);
  if (!key || !impact?.place) return;
  // Laisse la carte se ranger avant d'afficher le message.
  window.setTimeout(() => {
    toast.success(i18n.t(`map.atlas.impact.${key}`, { name: speciesLabel, place: impact.place }), {
      description: i18n.t('map.atlas.impact.description'),
      duration: 6000,
    });
  }, 1600);
};
