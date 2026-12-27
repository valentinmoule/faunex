/**
 * Retour haptique léger (web app + apps natives Android via Vibration API).
 * iOS Safari n'expose pas navigator.vibrate : l'appel est simplement ignoré.
 */
import { IS_NATIVE_APP } from '@/lib/platform';

const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator;

/** Tic bref — clic sur une carte, ouverture d'un détail. iOS n'a pas de vibration web : l'app native passe par le moteur haptique. */
export function hapticTap() {
  try {
    if (IS_NATIVE_APP) {
      void import('@capacitor/haptics')
        .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
        .catch(() => {});
      return;
    }
    if (canVibrate()) navigator.vibrate(15);
  } catch {
    /* unsupported */
  }
}

/** Impulsion de confirmation — espèce identifiée avec succès. */
export function hapticSuccess() {
  try {
    if (canVibrate()) navigator.vibrate([30, 40, 50]);
    void import('@capacitor/haptics')
      .then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Success }))
      .catch(() => {});
  } catch {
    /* unsupported */
  }
}

/** Séquence de découverte — montée rapide puis impact lors du rangement. */
export function hapticDiscovery() {
  try {
    if (canVibrate()) navigator.vibrate([24, 35, 42, 45, 85]);
    void import('@capacitor/haptics')
      .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Heavy }))
      .catch(() => {});
  } catch {
    /* unsupported */
  }
}

/** Double coup sourd — mauvaise réponse au quiz. */
export function hapticError() {
  try {
    if (canVibrate()) navigator.vibrate([30, 50, 30]);
    void import('@capacitor/haptics')
      .then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Error }))
      .catch(() => {});
  } catch {
    /* unsupported */
  }
}
