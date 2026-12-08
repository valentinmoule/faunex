import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Drawer } from 'vaul';
import { Download, Link2, Loader2, MoreHorizontal, Check } from 'lucide-react';
import { toast } from 'sonner';
import { subscribeShareSheet, type ShareRequest } from '@/lib/shareSheet';
import { shareToTarget, type ShareTargetId } from '@/lib/shareTargets';

const Glyph = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden><path d={d} /></svg>
);
const ICONS: Record<string, string> = {
  whatsapp: 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z',
  stories: 'M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.3-3.3a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z',
  tiktok: 'M16.6 2c.3 2.4 1.7 3.9 4 4.1v2.7a7 7 0 0 1-4-1.3v6.1c0 7.7-8.4 10.1-11.7 4.6-2.2-3.5-.9-9.7 6-9.9v2.9c-.5.1-1.1.2-1.6.4-1.5.5-2.4 1.5-2.2 3.2.5 3.2 6.4 4.2 5.9-2.1V2h3.6Z',
  messenger: 'M12 2C6.4 2 2 6.1 2 11.7c0 2.9 1.2 5.5 3.2 7.2V22l3-1.6c1.2.3 2.5.5 3.8.5 5.6 0 10-4.1 10-9.7S17.6 2 12 2Zm1 12.9-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8Z',
  facebook: 'M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12Z',
};
const APPS: { id: ShareTargetId; key: string; bg: string }[] = [
  { id: 'whatsapp', key: 'whatsapp', bg: 'bg-[hsl(142,70%,41%)]' },
  { id: 'stories', key: 'stories', bg: 'bg-gradient-to-br from-[hsl(45,100%,55%)] via-[hsl(330,85%,55%)] to-[hsl(270,75%,55%)]' },
  { id: 'tiktok', key: 'tiktok', bg: 'bg-foreground' },
  { id: 'messenger', key: 'messenger', bg: 'bg-gradient-to-br from-[hsl(210,100%,55%)] to-[hsl(290,85%,60%)]' },
  { id: 'facebook', key: 'facebook', bg: 'bg-[hsl(221,80%,50%)]' },
];

const ShareSheet = () => {
  const { t } = useTranslation();
  const [req, setReq] = useState<ShareRequest | null>(null);
  const [image, setImage] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);
  const [pending, setPending] = useState<ShareTargetId | null>(null);

  useEffect(() => subscribeShareSheet(setReq), []);

  useEffect(() => {
    setImage(null); setPreview(null);
    const src = req?.payload.image;
    if (!src) return;
    let cancelled = false; let url: string | null = null;
    setLoadingImage(true);
    (async () => {
      try {
        const blob = typeof src === 'function' ? await src() : src;
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage(blob); setPreview(url);
      } catch { if (!cancelled) toast.error(t('common.shareSheet.previewError')); }
      finally { if (!cancelled) setLoadingImage(false); }
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [req]);

  const close = () => req?.resolve('cancelled');
  const hasImage = !!req?.payload.image;
  const blocked = pending !== null || (hasImage && !image);

  const pick = async (target: ShareTargetId) => {
    if (!req) return;
    setPending(target);
    try {
      const result = await shareToTarget(target, req.payload, image ?? undefined);
      if (result === 'cancelled') return;
      if (result === 'copied') toast.success(t('common.shareSheet.copied'));
      if (result === 'downloaded') toast.success(t(target === 'download' ? 'common.shareSheet.saved' : 'common.shareSheet.savedOpenApp'));
      req.resolve(result);
    } catch {
      toast.error(t('common.shareSheet.error'));
    } finally { setPending(null); }
  };

  const p = req?.payload;
  return (
    <Drawer.Root open={!!req} onOpenChange={(o) => !o && close()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[1400] bg-foreground/40 backdrop-blur-sm" />
        <Drawer.Content aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[1401] mx-auto max-h-[92vh] max-w-lg rounded-t-3xl bg-background pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none">
          <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-muted" />
          <Drawer.Title className="px-5 pt-4 font-display text-lg font-bold">{p?.heading ?? t('common.shareSheet.title')}</Drawer.Title>

          <div className="max-h-[calc(92vh-4rem)] overflow-y-auto">
            {hasImage && (
              <div className="flex justify-center px-5 pt-4">
                <div className="flex h-[38vh] max-h-80 min-h-40 items-center justify-center">
                  {preview
                    ? <img src={preview} alt="" className="h-full w-auto rounded-2xl object-contain shadow-lg" />
                    : loadingImage && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
                </div>
              </div>
            )}

            <div className="mt-3 px-2">
              {hasImage && (
                <button type="button" onClick={() => pick('download')} disabled={blocked}
                  className="flex w-full items-center gap-4 px-3 py-3 text-left text-base font-semibold disabled:opacity-50">
                  {pending === 'download' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5 text-muted-foreground" />}
                  {t('common.shareSheet.save')}
                </button>
              )}
              <button type="button" onClick={() => pick('copy')} disabled={pending !== null}
                className="flex w-full items-center gap-4 px-3 py-3 text-left text-base font-semibold disabled:opacity-50">
                {pending === 'copy' ? <Check className="h-5 w-5 text-primary" /> : <Link2 className="h-5 w-5 text-muted-foreground" />}
                {t('common.shareSheet.copyLink')}
              </button>
              <button type="button" onClick={() => pick('system')} disabled={blocked}
                className="flex w-full items-center gap-4 px-3 py-3 text-left text-base font-semibold disabled:opacity-50">
                {pending === 'system' ? <Loader2 className="h-5 w-5 animate-spin" /> : <MoreHorizontal className="h-5 w-5 text-muted-foreground" />}
                {t('common.shareSheet.more')}
              </button>
            </div>

            <div className="mt-2 border-t border-border" />
            <div className="flex gap-4 overflow-x-auto px-5 py-4 [scrollbar-width:none]">
              {APPS.map(({ id, key, bg }) => (
                <button key={id} type="button" onClick={() => pick(id)} disabled={blocked}
                  className="flex w-16 shrink-0 flex-col items-center gap-2 disabled:opacity-50 active:scale-95 transition-transform">
                  <span className={`flex h-14 w-14 items-center justify-center rounded-full text-white ${bg}`}>
                    {pending === id ? <Loader2 className="h-6 w-6 animate-spin" /> : <Glyph d={ICONS[key]} />}
                  </span>
                  <span className="text-center text-[11px] font-medium leading-tight text-muted-foreground">{t(`common.shareSheet.apps.${key}`)}</span>
                </button>
              ))}
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
};

export default ShareSheet;
