/** Refus d'écriture dû à l'identité de la requête et non à son contenu :
 *  la requête est arrivée sans session valide (jeton expiré, non enregistré ou
 *  remplacé), donc les règles d'accès la traitent comme un visiteur anonyme. */
export const isAuthRejection = (err: unknown): boolean => {
  const e = (err ?? {}) as { message?: string; code?: string; status?: number; statusCode?: string | number };
  const message = String(e.message ?? err ?? '');
  const status = Number(e.status ?? e.statusCode ?? 0);
  return (
    /row-level security/i.test(message) ||
    /jwt|invalid (claim|token)|unauthorized/i.test(message) ||
    e.code === 'PGRST301' ||
    status === 401
  );
};

/** Erreur levée quand une mise à jour n'a touché aucune ligne : les règles
 *  d'accès filtrent en silence, sans erreur côté serveur. */
export const noRowWrittenError = () =>
  Object.assign(new Error('row-level security: no row written'), { code: 'NO_ROW_WRITTEN' });
