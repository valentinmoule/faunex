import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { walletKey } from '@/hooks/useWallet';

export default function EclatsActivity() {
  const { session, needsUsername } = useAuth();
  const client = useQueryClient();
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId || needsUsername) return;
    let disposed = false;
    const refresh = async () => {
      if (!disposed) await client.invalidateQueries({ queryKey: walletKey(userId) });
    };
    const visible = () => { void refresh(); };
    const gains = () => {
      void client.invalidateQueries({ queryKey: walletKey(userId) });
    };
    void refresh();
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('faunex:eclats', gains);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('faunex:eclats', gains);
    };
  }, [userId, needsUsername, client]);
  return null;
}