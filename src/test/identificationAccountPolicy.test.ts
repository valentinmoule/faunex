import { describe, expect, it } from 'vitest';
import { identificationAccountPolicy, IDENTIFICATION_PRIMARY_MODEL, IDENTIFICATION_FAST_MODEL } from '../../supabase/functions/identify-animal/accountPolicy';
import { identificationAttemptTimeoutMs } from '../../supabase/functions/identify-animal/attemptPolicy';

describe('identification attempt timing', () => {
  it('lets an AI answer arriving after 28 seconds complete instead of cutting it off', () => {
    expect(identificationAttemptTimeoutMs()).toBe(45_000);
  });
});

describe('identification account routing', () => {
  it('uses Gemini 3.8 Flash as the primary identification model', () => {
    expect(IDENTIFICATION_PRIMARY_MODEL).toBe('google/gemini-3.8-flash');
  });
  it('uses the stronger first pass for the requested demo account', () => {
    expect(identificationAccountPolicy('valentinmoulay+test@gmail.com')).toEqual({ demoAccount: true, boostedAccount: true });
  });
  it('uses Flash Lite as the fast first pass', () => {
    expect(IDENTIFICATION_FAST_MODEL).toBe('google/gemini-3.1-flash-lite');
  });
  it.each(['valentinmoulay@gmail.com', 'valentinmoulay+all@gmail.com', 'explorer@example.com', 'valentinmoulay+test@gmail.com.evil', null])('fast first pass with deep fallback for regular accounts: %s', (email) => {
    expect(identificationAccountPolicy(email)).toEqual({ demoAccount: false, boostedAccount: false });
  });
});