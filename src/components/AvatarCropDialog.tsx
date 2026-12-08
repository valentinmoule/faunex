import { useState } from 'react';
import { createPortal } from 'react-dom';
import Cropper, { type Area } from 'react-easy-crop';
import { useTranslation } from 'react-i18next';
import { Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cropDataUrl } from '@/components/capture/CropPhotoDialog';

export default function AvatarCropDialog({ photo, onCancel, onSave }: {
  photo: string; onCancel: () => void; onSave: (photo: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (!area || busy) return;
    setBusy(true);
    try { await onSave(await cropDataUrl(photo, area)); }
    catch { toast.error(t('profile.settings.errors.uploadError')); }
    finally { setBusy(false); }
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('profile.settings.avatarCrop.title')} data-avatar-crop
      onKeyDown={(event) => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); onCancel(); } }}
      className="fixed inset-0 z-[200] flex flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between px-4 pb-3 pt-[max(16px,env(safe-area-inset-top))]">
        <Button variant="ghost" size="icon" onClick={onCancel} disabled={busy} aria-label={t('capture.crop.cancel')}>
          <X className="size-5" />
        </Button>
        <h2 className="font-display text-base font-bold">{t('profile.settings.avatarCrop.title')}</h2>
        <span className="size-10" />
      </header>
      <div className="relative min-h-0 flex-1 bg-muted">
        <Cropper image={photo} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false}
          objectFit="contain" onCropChange={setCrop} onZoomChange={setZoom}
          onCropComplete={(_, pixels) => setArea(pixels)} />
      </div>
      <footer className="mx-auto w-full max-w-lg shrink-0 space-y-5 px-5 pt-5 pb-[max(22px,calc(env(safe-area-inset-bottom)+16px))]">
        <div className="flex items-center gap-4 text-muted-foreground">
          <ZoomOut className="size-5 shrink-0" aria-hidden />
          <input type="range" min={1} max={4} step={0.01} value={zoom} disabled={busy}
            onChange={(event) => setZoom(Number(event.target.value))} aria-label={t('capture.crop.zoom')}
            className="h-8 w-full accent-primary" />
          <ZoomIn className="size-5 shrink-0" aria-hidden />
        </div>
        <Button className="h-12 w-full" disabled={busy || !area} onClick={confirm}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {t('profile.settings.avatarCrop.save')}
        </Button>
      </footer>
    </div>,
    document.querySelector<HTMLElement>('[role="dialog"]:not([data-avatar-crop])') ?? document.body,
  );
}