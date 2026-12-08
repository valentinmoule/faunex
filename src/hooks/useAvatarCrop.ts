import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { prepareSourceImage, readFileAsDataUrl, dataUrlToBytes } from '@/lib/imageProcessing';
import { headerProfileKey } from '@/hooks/useHeaderData';

/** Both avatar entry points stage the photo locally until the crop is confirmed. */
export function useAvatarCrop(userId: string | undefined, onSaved: (url: string) => void) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<{ photo: string; owner: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const currentOwner = useRef(userId);
  currentOwner.current = userId;
  const photo = pending && pending.owner === userId ? pending.photo : null;

  const select = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !userId) return;
    if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
      toast.error(t('profile.settings.errors.onlyImages')); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('profile.settings.errors.imageTooLarge')); return;
    }
    setBusy(true);
    try {
      const normalized = await prepareSourceImage(await readFileAsDataUrl(file));
      if (!normalized) throw new Error('IMAGE_UNREADABLE');
      if (currentOwner.current === userId) setPending({ photo: normalized, owner: userId });
    } catch { toast.error(t('profile.settings.errors.imageUnreadable')); }
    finally { setBusy(false); }
  };

  const save = async (cropped: string) => {
    if (!userId || pending?.owner !== userId) throw new Error('ACCOUNT_CHANGED');
    setBusy(true);
    try {
      const filePath = `${userId}/avatar.jpg`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, dataUrlToBytes(cropped), {
        cacheControl: '3600', upsert: true, contentType: 'image/jpeg',
      });
      if (uploadError) throw uploadError;
      if (currentOwner.current !== userId) throw new Error('ACCOUNT_CHANGED');
      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const url = `${data.publicUrl}?t=${Date.now()}`;
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('user_id', userId);
      if (error) throw error;
      if (currentOwner.current !== userId) return;
      onSaved(url);
      setPending(null);
      void queryClient.invalidateQueries({ queryKey: headerProfileKey(userId) });
      toast.success(t('profile.settings.success.photoUpdated'));
    } finally { setBusy(false); }
  };

  return { photo, busy, select, save, cancel: () => setPending(null) };
}