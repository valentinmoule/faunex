import { supabase } from '@/integrations/supabase/client';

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

type RowsResult = { data: unknown[] | null; error: unknown };

/** Écrit sur une capture de l'explorateur (modification ou libération) et
 *  vérifie qu'une ligne a bien été touchée. Si le serveur refuse faute de
 *  session valide, la session est renouvelée et l'écriture rejouée une fois.
 *  `run` doit terminer par `.select('id')` pour renvoyer les lignes écrites. */
export async function writeCaptureRows(run: () => PromiseLike<RowsResult>): Promise<{ error: unknown | null }> {
  const once = async (): Promise<unknown | null> => {
    const { data, error } = await run();
    if (error) return error;
    return data?.length ? null : noRowWrittenError();
  };
  let failure = await once();
  if (failure && isAuthRejection(failure)) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data?.session) return { error: new Error('SESSION_EXPIRED') };
    failure = await once();
  }
  return { error: failure };
}
