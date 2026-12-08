import { IS_NATIVE_APP } from '@/lib/platform';
import type { SharePayload, ShareResult } from '@/lib/shareSheet';

export type ShareTargetId = 'whatsapp' | 'stories' | 'tiktok' | 'messenger' | 'facebook' | 'copy' | 'download' | 'system';

const isMobile = () => IS_NATIVE_APP || /android|iphone|ipad|ipod/i.test(navigator.userAgent);
const isCancel = (err: unknown) => /abort|cancel|annul/i.test(`${(err as Error)?.name ?? ''} ${(err as Error)?.message ?? ''}`);
const message = (p: SharePayload) => `${p.text}${p.url ? ` ${p.url}` : ''}`.trim();

export const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

const openExternal = async (url: string) => {
  if (IS_NATIVE_APP && !url.startsWith('http')) { window.location.href = url; return; }
  if (IS_NATIVE_APP) {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url });
    return;
  }
  if (!url.startsWith('http')) { window.location.href = url; return; }
  window.open(url, '_blank', 'noopener,noreferrer');
};

const blobToBase64 = (blob: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1] ?? '');
  r.onerror = rej;
  r.readAsDataURL(blob);
});

/** Feuille système (avec l'image si fournie). Renvoie null si indisponible. */
export const systemShare = async (p: SharePayload, image?: Blob): Promise<ShareResult | null> => {
  const fileName = p.fileName ?? 'faunex.png';
  if (IS_NATIVE_APP) {
    try {
      const { Share } = await import('@capacitor/share');
      let files: string[] | undefined;
      if (image) {
        try {
          const { Filesystem, Directory } = await import('@capacitor/filesystem');
          const w = await Filesystem.writeFile({ path: fileName, data: await blobToBase64(image), directory: Directory.Cache });
          files = [w.uri];
        } catch { /* partage sans fichier */ }
      }
      await Share.share({ title: p.title, text: files ? message(p) : p.text, url: files ? undefined : p.url, files, dialogTitle: p.title });
      return 'shared';
    } catch (err) {
      if (isCancel(err)) return 'cancelled';
      return null;
    }
  }
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share) return null;
  const file = image ? new File([image], fileName, { type: image.type || 'image/png' }) : null;
  const data: ShareData = file && nav.canShare?.({ files: [file] })
    ? { files: [file], title: p.title, text: message(p) }
    : { title: p.title, text: p.text, url: p.url };
  try { await nav.share(data); return 'shared'; }
  catch (err) { return isCancel(err) ? 'cancelled' : null; }
};

const copy = async (p: SharePayload): Promise<ShareResult> => {
  await navigator.clipboard.writeText(p.url || message(p));
  return 'copied';
};

/** Partage vers une cible. Instagram et TikTok n'ont pas d'API web : feuille système avec l'image, sinon image enregistrée. */
export const shareToTarget = async (target: ShareTargetId, p: SharePayload, image?: Blob): Promise<ShareResult> => {
  const fileName = p.fileName ?? 'faunex.png';
  const enc = encodeURIComponent;
  switch (target) {
    case 'copy': return copy(p);
    case 'download':
      if (!image) return copy(p);
      downloadBlob(image, fileName);
      return 'downloaded';
    case 'whatsapp':
      if (image) { const r = await systemShare(p, image); if (r) return r; }
      await openExternal(`https://wa.me/?text=${enc(message(p))}`);
      return 'shared';
    case 'messenger':
      if (p.url && isMobile()) { await openExternal(`fb-messenger://share/?link=${enc(p.url)}`); return 'shared'; }
      return (await systemShare(p, image)) ?? copy(p);
    case 'facebook':
      if (image && isMobile()) { const r = await systemShare(p, image); if (r) return r; }
      if (image) downloadBlob(image, fileName);
      await openExternal(`https://www.facebook.com/sharer/sharer.php?u=${enc(p.url ?? 'https://faunex.fr')}`);
      return image ? 'downloaded' : 'shared';
    case 'stories':
    case 'tiktok': {
      const r = await systemShare(p, image);
      if (r) return r;
      if (image) { downloadBlob(image, fileName); return 'downloaded'; }
      return copy(p);
    }
    case 'system':
    default:
      return (await systemShare(p, image)) ?? copy(p);
  }
};
