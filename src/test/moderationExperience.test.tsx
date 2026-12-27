import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), writes: vi.fn(), session: { user: { id: 'staff' } } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: mocks.session }) }));
vi.mock('@/hooks/useStaffRole', () => ({ useStaffRole: () => ({ isAdmin: false }) }));
vi.mock('@/components/AnalyticsDashboard', () => ({ default: () => null }));
vi.mock('@/components/SpeciesReportsPanel', () => ({ default: () => null }));
vi.mock('@/components/HolographicCard', () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  functions: { invoke: mocks.invoke },
  from: (table: string) => {
    const rows = table === 'captures' ? [
      { id: 'new', animal_name: 'Lapin domestique', created_at: '2026-12-27', user_id: 'explorer', image_url: 'photo.jpg' },
      { id: 'correction', animal_name: 'Araignée crabe', correction_name: 'Thomise variable', correction_note: 'Nouvelle proposition', created_at: '2026-12-26', user_id: 'explorer', image_url: 'photo.jpg' },
    ] : table === 'profiles' ? [{ user_id: 'explorer', username: 'explorer' }] : [];
    const result = { data: rows, error: null, count: 0 };
    const builder: any = {
      select: () => builder, eq: () => builder, in: () => builder, order: () => builder,
      maybeSingle: () => Promise.resolve({ data: null }),
      then: (resolve: any) => Promise.resolve(result).then(resolve),
      update: mocks.writes, delete: mocks.writes, insert: mocks.writes,
    };
    return builder;
  },
} }));
import ModerationPage from '@/pages/ModerationPage';

function open() { return render(<MemoryRouter><ModerationPage /></MemoryRouter>); }
describe('Moderation presentation preserves decisions', () => {
  beforeEach(async () => { vi.clearAllMocks(); await i18n.changeLanguage('fr'); });
  it('separates corrections from new captures without removing either from the queue', async () => {
    open();
    await screen.findByRole('heading', { name: 'Lapin domestique' });
    fireEvent.click(screen.getByRole('button', { name: 'Corrections 1' }));
    expect(screen.getByRole('heading', { name: 'Araignée crabe' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Lapin domestique' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelles 1' }));
    expect(screen.getByRole('heading', { name: 'Lapin domestique' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Araignée crabe' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Toutes 2' }));
    expect(screen.getByRole('heading', { name: 'Araignée crabe' })).toBeInTheDocument();
    expect(mocks.writes).not.toHaveBeenCalled();
  });
  it('opens and cancels rejection without a decision or AI request', async () => {
    open();
    await screen.findByRole('heading', { name: 'Lapin domestique' });
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelles 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rejeter' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Humain sur la photo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rejeter avec ce motif' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Autre motif : écris-le toi-même…'), { target: { value: 'Mon motif' } });
    expect(screen.getByRole('button', { name: 'Rejeter avec ce motif' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.writes).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('shows failed previews in the errors filter without approving or rejecting', async () => {
    mocks.invoke.mockResolvedValue({ data: { code: 'ai_error', error: 'Erreur simulée' }, error: null });
    open();
    await screen.findByRole('heading', { name: 'Lapin domestique' });
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelles 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Prévisualiser avec l’IA' }));
    await screen.findByText('Erreur simulée');
    fireEvent.click(screen.getByRole('button', { name: 'En erreur 1' }));
    expect(screen.getByRole('heading', { name: 'Lapin domestique' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Araignée crabe' })).not.toBeInTheDocument();
    expect(mocks.writes).not.toHaveBeenCalled();
  });
});
