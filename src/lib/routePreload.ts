/** The same promises back lazy routes and intent preloading. Failed loads can retry. */
const loaders = {
  '/home': () => import('@/pages/BestiairePage'),
  '/explorers': () => import('@/pages/ExplorersPage'),
  '/capture': () => import('@/pages/CapturePage'),
  '/defis': () => import('@/pages/ChallengesPage'),
  '/notifications': () => import('@/pages/NotificationsPage'),
  '/apprendre': () => import('@/pages/LearningPage'),
  '/settings': () => import('@/pages/SettingsPage'),
};
type TabPath = keyof typeof loaders;
const pending = new Map<TabPath, ReturnType<typeof loaders[TabPath]>>();
export function loadTab(path: TabPath) {
  const existing = pending.get(path);
  if (existing) return existing;
  const request = loaders[path]().catch(error => { pending.delete(path); throw error; });
  pending.set(path, request);
  return request;
}
export function prefetchRoute(path: string) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return;
  const [pathname, search] = path.split('?');
  if (pathname === '/home' && new URLSearchParams(search).get('tab') === 'map') {
    void loadMapPage().catch(() => {});
  } else if (Object.prototype.hasOwnProperty.call(loaders, pathname)) {
    void loadTab(pathname as TabPath).catch(() => {});
  }
}
/** La carte (Terrain) embarque tout le moteur cartographique : chargée à part de Mon Faunex. */
let mapRequest: Promise<typeof import('@/pages/MapPage')> | null = null;
export function loadMapPage() {
  mapRequest ??= import('@/pages/MapPage').catch((error) => { mapRequest = null; throw error; });
  return mapRequest;
}
/** Une session enregistrée sur l'appareil : l'ouverture mènera à Mon Faunex. */
function hasStoredSession() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      if (/^sb-.+-auth-token$/.test(localStorage.key(i) ?? '')) return true;
    }
  } catch { /* stockage indisponible */ }
  return false;
}
/**
 * Au lancement, le code de l'écran d'arrivée se charge pendant la vérification de session
 * au lieu d'attendre qu'elle soit terminée. C'est l'écran demandé, pas une anticipation :
 * l'économie de données ne s'applique pas.
 */
export function preloadEntryRoute(pathname: string) {
  const path = Object.prototype.hasOwnProperty.call(loaders, pathname) ? pathname as TabPath
    : (pathname === '/' || pathname === '/auth') && hasStoredSession() ? '/home' : null;
  if (path) void loadTab(path).catch(() => {});
}
