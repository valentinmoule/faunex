import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), uid: 'alice', completed: false, progress: 0, claimed: false, premium: false, table: '', refresh: undefined as (() => void) | undefined }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { user: { id: mocks.uid } } }) }));
vi.mock('@/hooks/useSubscription', () => ({ useSubscription: () => ({ isPremium: mocks.premium, loading: false }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/components/rewards/RewardBurst', () => ({ default: () => null }));
vi.mock('@/lib/haptics', () => ({ hapticSuccess: () => {} }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: mocks.rpc, from: mocks.from,
  channel: () => { const chain = { on: (_event: unknown, filter: { table: string }, cb: () => void) => { mocks.table = filter.table; mocks.refresh = cb; return chain; }, subscribe: () => chain }; return chain; },
  removeChannel: vi.fn(),
} }));
import QuestsInline from '@/components/QuestsInline';
import { usePendingQuestRewards } from '@/hooks/usePendingQuestRewards';

describe('Challenges query cache', () => {
  let client: QueryClient;
  const mount = () => render(<QueryClientProvider client={client}><MemoryRouter><QuestsInline /></MemoryRouter></QueryClientProvider>);
  beforeEach(() => {
    mocks.uid = 'alice'; mocks.completed = false; mocks.progress = 0; mocks.claimed = false; mocks.premium = false;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mocks.rpc.mockReset().mockImplementation(async (name: string) => {
      if (name === 'claim_quest_reward') { mocks.claimed = true; return { data: true, error: null }; }
      return { data: [], error: null };
    });
    mocks.from.mockReset().mockImplementation(() => { const chain = { select: () => chain, eq: () => chain, gte: () => chain, then: (resolve: (value: unknown) => unknown) => Promise.resolve({ count: mocks.completed && !mocks.claimed ? 1 : 0 }).then(resolve), order: async () => ({ data: [{ id: `${mocks.uid}-quest`, quest_type: 'capture_different', description: `${mocks.uid} quest`, target: 2, progress: mocks.progress, completed: mocks.completed, claimed: mocks.claimed, xp_reward: 25, period: 'day' }], error: null }) }; return chain; });
  });
  afterEach(() => { client.clear(); });
  it('refreshes the first capture on return, then the second through realtime', async () => {
    const first = mount(); await screen.findByText('alice quest');
    expect(screen.getByText('0/2')).toBeInTheDocument();
    const calls = mocks.from.mock.calls.length;
    const ensures = mocks.rpc.mock.calls.filter(([name]) => name === 'ensure_weekly_quests').length;
    first.unmount();
    mocks.progress = 1;
    const revisit = mount();
    expect(screen.getByText('alice quest')).toBeInTheDocument();
    await screen.findByText('1/2');
    expect(mocks.from.mock.calls.length).toBeGreaterThan(calls);
    expect(mocks.rpc.mock.calls.filter(([name]) => name === 'ensure_weekly_quests')).toHaveLength(ensures + 1);
    expect(mocks.table).toBe('daily_quests');
    mocks.progress = 2;
    mocks.completed = true;
    await act(async () => { mocks.refresh?.(); });
    await screen.findByRole('button', { name: 'profile.quests.claim' });
    expect(screen.getByText('2/2')).toBeInTheDocument();
    expect(mocks.from.mock.calls.length).toBeGreaterThan(calls);
    fireEvent.click(screen.getByRole('button', { name: 'profile.quests.claim' }));
    await waitFor(() => expect(screen.queryByText('alice quest')).not.toBeInTheDocument());
    revisit.unmount();
    const afterClaim = mount();
    expect(screen.queryByText('alice quest')).not.toBeInTheDocument();
    expect(mocks.rpc.mock.calls.filter(([name]) => name === 'claim_quest_reward')).toHaveLength(1);
    afterClaim.unmount();
  });
  it('does not reuse another account quests', async () => {
    const first = mount(); await screen.findByText('alice quest'); first.unmount();
    mocks.uid = 'bob'; const second = mount();
    expect(screen.queryByText('alice quest')).not.toBeInTheDocument();
    await screen.findByText('bob quest'); second.unmount();
  });
  it('updates 0/2 to 1/2 while the quest stays open', async () => {
    const view = mount();
    await screen.findByText('0/2');
    expect(mocks.table).toBe('daily_quests');
    mocks.progress = 1;
    await act(async () => { mocks.refresh?.(); });
    await screen.findByText('1/2');
    expect(screen.queryByRole('button', { name: 'profile.quests.claim' })).not.toBeInTheDocument();
    view.unmount();
  });
  it('refreshes the reward dot on return and on the underlying quest table update', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const first = renderHook(() => usePendingQuestRewards(), { wrapper });
    await waitFor(() => expect(mocks.from).toHaveBeenCalled());
    await waitFor(() => expect(first.result.current).toBe(0));
    first.unmount();
    mocks.completed = true;
    const revisit = renderHook(() => usePendingQuestRewards(), { wrapper });
    await waitFor(() => expect(revisit.result.current).toBe(1));
    expect(mocks.table).toBe('daily_quests');
    mocks.claimed = true;
    await act(async () => { mocks.refresh?.(); });
    await waitFor(() => expect(revisit.result.current).toBe(0));
    revisit.unmount();
  });
});