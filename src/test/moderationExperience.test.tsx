import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  it('keeps corrections and new captures together in the queue', async () => {
    open();
    expect(await screen.findByRole('heading', { name: 'Lapin domestique' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Araignée crabe' })).toBeInTheDocument();
    expect(mocks.writes).not.toHaveBeenCalled();
  });
  it('opens and cancels rejection without a decision or AI request', async () => {
    open();
    await screen.findByRole('heading', { name: 'Lapin domestique' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Rejeter' })[0]);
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
  it('separates keeping the current species from rejecting a correction capture', async () => {
    open();
    await screen.findByRole('heading', { name: 'Araignée crabe' });
    const correction = within(screen.getByRole('article', { name: 'Araignée crabe' }));
    fireEvent.click(correction.getByRole('button', { name: 'Garder l’espèce actuelle' }));
    expect(correction.getByRole('button', { name: 'Confirmer et garder' })).toBeInTheDocument();
    fireEvent.click(correction.getByRole('button', { name: 'Annuler' }));
    expect(correction.queryByRole('button', { name: 'Confirmer et garder' })).not.toBeInTheDocument();
    fireEvent.click(correction.getByText('Identification avancée'));
    fireEvent.click(correction.getByRole('button', { name: 'Rejeter la capture…' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(mocks.writes).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('keeps failed previews in the queue without approving or rejecting', async () => {
    mocks.invoke.mockResolvedValue({ data: { code: 'ai_error', error: 'Erreur simulée' }, error: null });
    open();
    await screen.findByRole('heading', { name: 'Lapin domestique' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Prévisualiser avec l’IA' })[0]);
    await screen.findByText('Erreur simulée');
    expect(screen.getByRole('heading', { name: 'Lapin domestique' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Araignée crabe' })).toBeInTheDocument();
    expect(mocks.writes).not.toHaveBeenCalled();
  });
});
