import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendNativePush } from '../../supabase/functions/_shared/native-push';

declare global {
  const Deno: { env: { get(name: string): string | undefined } };
}

afterEach(() => vi.unstubAllGlobals());

function client(push: boolean, email: boolean) {
  vi.stubGlobal('Deno', { env: { get: () => 'test-config' } });
  const from = vi.fn((table: string) => {
    const chain: any = {
      select: () => chain,
      eq: () => table === 'profiles' ? chain : Promise.resolve({ data: [], error: null }),
      maybeSingle: () => Promise.resolve({ data: { notify_push_reminders: push, marketing_emails: email }, error: null }),
    };
    return chain;
  });
  return { from };
}

describe('independent return reminder channels', () => {
  const payload = { title: 'Faunex', body: 'Reviens explorer', url: '/home', tag: 'reminder' };
  it('blocks push when disabled even if email reminders are enabled', async () => {
    const db = client(false, true);
    expect(await sendNativePush(db, 'owner', payload, 'inactivity-email')).toEqual({ skipped: 'preference_disabled' });
    expect(db.from).not.toHaveBeenCalledWith('native_push_devices');
  });
  it('allows the push device lookup when email reminders are disabled', async () => {
    const db = client(true, false);
    expect(await sendNativePush(db, 'owner', payload, 'inactivity-email')).toEqual({ skipped: 'no_devices' });
    expect(db.from).toHaveBeenCalledWith('native_push_devices');
  });
});