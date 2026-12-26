import { describe, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { startLesson } from '@/lib/learning';
describe('Personal games stay compatible with older clients', () => {
  it('asks explicitly for personal games from this app version', async () => {
    rpc.mockResolvedValueOnce({ data: { id: 'attempt' }, error: null });
    expect(await startLesson('path', 'lesson')).toEqual({ id: 'attempt' });
    expect(rpc).toHaveBeenCalledWith('learning_start', { p_path: 'path', p_lesson: 'lesson', p_personal: true });
  });
});
