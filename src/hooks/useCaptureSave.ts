import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { dataUrlToBytes } from '@/lib/imageProcessing';
import type { AnimalResult, GeoTag } from '@/types/capture';
import { logDatasetEvent } from '@/lib/dataset';
import { isSpeciesBinomial } from '@/lib/sharedBinomials';
import { isPlaceholderName } from '@/lib/placeholderNames';
import { announceAtlasImpact } from '@/lib/atlasImpact';
import { isAuthRejection, noRowWrittenError } from '@/lib/captureSession';

interface SaveContext {
  userId: string | undefined;
  photo: string | null;
  geo: GeoTag;
  /** Date de prise de vue (EXIF) d'une photo importée. */
  takenAt?: string | null;
}

/** Persistence layer for captures: storage upload, insert, duplicate replace, manual submission. */
export const useCaptureSave = ({ userId, photo, geo, takenAt = null }: SaveContext) => {
  const [saving, setSaving] = useState(false);
  const [defaultShare, setDefaultShare] = useState(true);

  useEffect(() => {
    if (!userId) return;
    supabase
      .rpc('get_my_profile')
      .then(({ data }) => {
        if (data) setDefaultShare(data.default_share_captures !== false);
      });
  }, [userId]);

  /** Identifiant réellement porté par la session au moment de l'écriture.
   *  Une session expirée (ou rafraîchie sur un autre compte) faisait échouer
   *  l'insertion APRÈS le téléversement de la photo : l'explorateur perdait sa
   *  capture. On rafraîchit donc la session avant d'écrire. */
  const resolveSessionUserId = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    let id = data.session?.user?.id ?? null;
    const expiresAt = data.session?.expires_at;
    // Jeton absent ou sur le point d'expirer : on le renouvelle avant d'écrire,
    // sinon la requête part sans identité et les règles d'accès la refusent.
    if (!id || (expiresAt && expiresAt * 1000 < Date.now() + 30_000)) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      id = refreshed?.session?.user?.id ?? null;
    }
    if (!id) throw new Error('SESSION_EXPIRED');
    return id;
  }, []);

  const uploadImage = useCallback(async (uid?: string) => {
    if (!photo || !userId) return null;
    const ownerId = uid ?? userId;
    const fileName = `${ownerId}/observations/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('captures')
      .upload(fileName, dataUrlToBytes(photo), { contentType: 'image/jpeg' });
    if (uploadError) throw uploadError;
    const { data: urlData } = supabase.storage.from('captures').getPublicUrl(fileName);
    return urlData.publicUrl;
  }, [photo, userId]);

  /** Téléverse la photo puis écrit la capture. Si le serveur refuse l'écriture
   *  faute de session valide, la session est renouvelée et l'écriture rejouée
   *  une fois, en réutilisant la photo déjà téléversée pour ce compte. */
  const writeWithSession = useCallback(
    async <T,>(write: (ownerId: string, imageUrl: string) => Promise<T>): Promise<{ imageUrl: string; value: T } | null> => {
      const uploaded = new Map<string, string>();
      const attempt = async (ownerId: string) => {
        let imageUrl = uploaded.get(ownerId) ?? null;
        if (!imageUrl) {
          imageUrl = await uploadImage(ownerId);
          if (!imageUrl) return null;
          uploaded.set(ownerId, imageUrl);
        }
        return { imageUrl, value: await write(ownerId, imageUrl) };
      };
      const ownerId = await resolveSessionUserId();
      try {
        return await attempt(ownerId);
      } catch (err) {
        if (!isAuthRejection(err)) throw err;
        const { data, error } = await supabase.auth.refreshSession();
        const freshId = data?.session?.user?.id;
        if (error || !freshId) throw new Error('SESSION_EXPIRED');
        return await attempt(freshId);
      }
    },
    [resolveSessionUserId, uploadImage]
  );

  const findByName = useCallback(
    async (animalName: string) => {
      if (!userId) return null;
      // Même règle que l'index serveur : nom commun sans espaces superflus,
      // insensible à la casse (jokers % et _ neutralisés).
      const key = animalName.trim().toLowerCase();
      const pattern = key.replace(/[\\%_]/g, (c) => `\\${c}`);
      const { data } = await supabase
        .from('captures')
        .select('id, image_url, animal_name, status')
        .eq('user_id', userId)
        // Une capture refusée n'est pas dans le Faunex : elle ne bloque rien.
        .in('status', ['approved', 'pending_review'])
        .ilike('animal_name', `%${pattern}%`)
        .limit(20);
      const match = (data ?? []).find((c) => (c.animal_name ?? '').trim().toLowerCase() === key);
      return match ?? null;
    },
    [userId]
  );

  const findDuplicate = useCallback(
    async (animalName: string, scientificName?: string | null) => {
      if (!userId) return null;

      // Rejouer d'abord la résolution appliquée par les triggers d'insertion. Sans
      // cela, « Porc domestique » / Sus domesticus est inséré comme « Cochon
      // domestique » / Sus scrofa domesticus : l'index unique voit le doublon,
      // tandis que le client cherchait encore les libellés proposés par l'IA.
      const { data: identities } = await supabase.rpc('resolve_species_identity', {
        p_name: animalName,
        p_scientific: scientificName ?? '',
      });
      const resolved = identities?.[0];

      const names = Array.from(new Set(
        [animalName, resolved?.matched ? resolved.name : null]
          .filter((value): value is string => Boolean(value?.trim()))
      ));
      const scientificNames = Array.from(new Set(
        [scientificName, resolved?.matched ? resolved.scientific_name : null]
          .filter((value): value is string => Boolean(value?.trim()))
      ));

      // Le doublon se juge d'abord sur l'espèce (nom scientifique) : deux noms communs
      // différents peuvent désigner le même taxon. Les races domestiques partageant
      // un binôme sont volontairement comparées uniquement par leur nom commun.
      for (const candidate of scientificNames) {
        if (!isSpeciesBinomial(candidate)) continue;
        const { data } = await supabase
          .from('captures')
          .select('id, image_url, animal_name, status')
          .eq('user_id', userId)
          .in('status', ['approved', 'pending_review'])
          .ilike('scientific_name', candidate.trim())
          .limit(1);
        if (data && data.length > 0) return data[0];
      }

      for (const candidate of names) {
        const byName = await findByName(candidate);
        if (byName) return byName;
      }
      return null;
    },
    [findByName, userId]
  );


  const insertCapture = useCallback(
    async (animal: AnimalResult) => {
      if (!photo || !userId) return null;
      setSaving(true);
      try {
        const written = await writeWithSession(async (ownerId, imageUrl) => {
        const { data: inserted, error } = await supabase.from('captures').insert({
          user_id: ownerId,
          image_url: imageUrl,
          animal_name: animal.animal_name,
          scientific_name: animal.scientific_name,
          category: animal.category,
          description: animal.description,
          habitat: animal.habitat,
          diet: animal.diet,
          conservation: animal.conservation,
          fun_fact: animal.fun_fact,
          rarity: animal.rarity,
          iucn_status: animal.iucn_status ?? null,
          shared: defaultShare,
          caption: null,
          location: geo.name || null,
          taken_at: takenAt,
          latitude: geo.coords?.lat || null,
          longitude: geo.coords?.lng || null,
          subject_bbox: animal.subject_bbox ?? null,
          economy_validation_id: animal.economy_validation_id ?? null,
        }).select('id').single();
        if (error) throw error;
        return inserted;
        });
        if (!written) return null;
        const { imageUrl, value: inserted } = written;
        if (inserted?.id) void announceAtlasImpact(inserted.id, animal.animal_name);
        // Dataset : l'explorateur a accepté la proposition de l'IA.
        void logDatasetEvent({
          event_type: 'user_accepted',
          source: 'client',
          image_url: imageUrl,
          predicted_name: animal.animal_name,
          predicted_scientific_name: animal.scientific_name ?? null,
          predicted_category: animal.category ?? null,
          predicted_rarity: animal.rarity ?? null,
          confidence: animal.confidence ?? null,
          subject_bbox: animal.subject_bbox ?? null,
          label_name: animal.animal_name,
          label_scientific_name: animal.scientific_name ?? null,
          label_category: animal.category ?? null,
          label_rarity: animal.rarity ?? null,
          location: geo.name || null,
          latitude: geo.coords?.lat ?? null,
          longitude: geo.coords?.lng ?? null,
        });
        return imageUrl;
      } finally {
        setSaving(false);
      }
    },
    [photo, userId, writeWithSession, defaultShare, geo, takenAt]
  );

  const replaceCapture = useCallback(
    async (animal: AnimalResult, captureId: string) => {
      if (!photo || !userId) return null;
      setSaving(true);
      try {
        const written = await writeWithSession(async (_ownerId, imageUrl) => {
        const { data: updated, error } = await supabase
          .from('captures')
          .update({
            image_url: imageUrl,
            scientific_name: animal.scientific_name,
            category: animal.category,
            description: animal.description,
            habitat: animal.habitat,
            diet: animal.diet,
            conservation: animal.conservation,
            fun_fact: animal.fun_fact,
            rarity: animal.rarity,
            iucn_status: animal.iucn_status ?? null,
            shared: defaultShare,
            caption: null,
            location: geo.name || null,
            taken_at: takenAt,
            latitude: geo.coords?.lat || null,
            longitude: geo.coords?.lng || null,
            subject_bbox: animal.subject_bbox ?? null,
          })
          .eq('id', captureId)
          .select('id');
        if (error) throw error;
        // Sans session valide, la mise à jour ne touche aucune ligne et ne
        // renvoie aucune erreur : l'ancienne photo restait en place en silence.
        if (!updated?.length) throw noRowWrittenError();
        });
        return written?.imageUrl ?? null;
      } finally {
        setSaving(false);
      }
    },
    [photo, userId, writeWithSession, defaultShare, geo, takenAt]
  );

  const submitManualEntry = useCallback(
    async (entry: { name: string; species: string; description: string; observationContext?: 'wild' | 'captive' }) => {
      if (!photo || !userId) return false;
      if (isPlaceholderName(entry.name)) return false;
      setSaving(true);
      try {
        const written = await writeWithSession(async (ownerId, imageUrl) => {
        const { data: inserted, error } = await supabase
          .from('captures')
          .insert({
            user_id: ownerId,
            image_url: imageUrl,
            animal_name: entry.name,
            scientific_name: entry.species || null,
            category: null,
            description: entry.description,
            habitat: null,
            diet: null,
            conservation: null,
            fun_fact: null,
            rarity: 'common',
            shared: defaultShare,
            caption: null,
            location: geo.name || null,
            observation_context: entry.observationContext ?? null,
            taken_at: takenAt,
            latitude: geo.coords?.lat || null,
            longitude: geo.coords?.lng || null,
            status: 'pending_review',
          })
          .select('id')
          .single();
        if (error) throw error;
        return inserted;
        });
        if (!written) return false;
        const { imageUrl, value: inserted } = written;
        // Dataset : saisie manuelle de l'explorateur (correction ou contestation
        // de l'IA). Le label n'est PAS une vérité terrain avant modération.
        void logDatasetEvent({
          event_type: 'user_correction',
          source: 'client',
          capture_id: inserted?.id ?? null,
          image_url: imageUrl,
          label_name: entry.name,
          label_scientific_name: entry.species || null,
          user_description: entry.description || null,
          location: geo.name || null,
          latitude: geo.coords?.lat ?? null,
          longitude: geo.coords?.lng ?? null,
        });
        // Pré-modération automatique : si l'IA confirme le nom sans ambiguïté,
        // la capture est validée immédiatement, sinon elle reste en modération.
        if (inserted?.id) {
          supabase.functions
            .invoke('auto-moderate-capture', { body: { capture_id: inserted.id } })
            .then(({ error: autoError }) => {
              if (autoError) console.error('auto-moderate-capture failed', autoError);
            });
        }
        return true;

      } finally {
        setSaving(false);
      }
    },
    [photo, userId, writeWithSession, defaultShare, geo, takenAt]
  );

  return { saving, defaultShare, findDuplicate, insertCapture, replaceCapture, submitManualEntry };
};
