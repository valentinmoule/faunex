import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { AnimalCard } from '@/data/mockData';
import { buildShareImage, shareFileName, shareLink, shareText } from '@/lib/shareCapture';
import { openShareSheet } from '@/lib/shareSheet';

interface Props {
  card: AnimalCard | null;
  open: boolean;
  onClose: () => void;
  /** Carte d'un autre explorateur : titre neutre. */
  isOwner?: boolean;
}

/** Ouvre la feuille de partage commune avec l'image de la carte. */
const ShareCaptureSheet = ({ card, open, onClose, isOwner = true }: Props) => {
  const { t } = useTranslation();
  useEffect(() => {
    if (!open || !card) return;
    openShareSheet({
      heading: t(isOwner ? 'capture.share.title' : 'capture.share.titleOther'),
      title: 'Faunex',
      text: shareText(card),
      url: shareLink(card),
      fileName: shareFileName(card),
      image: () => buildShareImage(card),
    }).then(onClose);
  }, [open, card]);
  return null;
};

export default ShareCaptureSheet;
