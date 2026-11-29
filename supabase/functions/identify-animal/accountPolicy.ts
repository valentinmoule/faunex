export const IDENTIFICATION_PRIMARY_MODEL = 'google/gemini-3.8-flash';
/** Fast first pass for every account; the primary model only runs as the deep pass when needed. */
export const IDENTIFICATION_FAST_MODEL = 'google/gemini-3.1-flash-lite';

/** Only pass the email returned by server-side auth.getUser, never request fields. */
export function identificationAccountPolicy(authenticatedEmail?: string | null) {
  const email = (authenticatedEmail ?? '').trim().toLowerCase();
  const demoAccount = email === 'valentinmoulay+test@gmail.com';
  return {
    demoAccount,
    boostedAccount: demoAccount,
  };
}