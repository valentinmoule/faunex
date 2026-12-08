import { openShareSheet, type ShareResult } from '@/lib/shareSheet';

interface ShareContent {
  title: string;
  text: string;
  url: string;
}

export type { ShareResult };

/** Ouvre la feuille de partage Faunex (WhatsApp, Instagram, TikTok, Messenger…). */
export const shareContent = (content: ShareContent): Promise<ShareResult> => openShareSheet(content);
