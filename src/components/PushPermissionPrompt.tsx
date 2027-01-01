import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { isPushSupported, subscribeToPush, getPushPermission } from '@/lib/pushNotifications';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { isShelveBusy } from '@/lib/shelveAnimation';
import { finishPermissionOpportunity, hasPermissionOpportunity, permissionDelay, PERMISSION_ACTIVITY_EVENT, resetPermissionOpportunity } from '@/lib/permissionTiming';

const STORAGE_KEY = 'faunex_push_prompt_dismissed_at';
const DISMISS_DAYS = 14;

export function PushPermissionPrompt() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const account = useRef(session?.user.id);

  useEffect(() => {
    setShow(false);
    if (account.current !== session?.user.id) {
      resetPermissionOpportunity();
      account.current = session?.user.id;
    }
    if (!session) { resetPermissionOpportunity(); return; }
    if (!isPushSupported()) return;

    const dismissed = localStorage.getItem(STORAGE_KEY);
    if (dismissed) {
      const days = (Date.now() - parseInt(dismissed, 10)) / 86400000;
      if (days < DISMISS_DAYS) return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let checkedPermission: string | undefined;
    const check = async () => {
      clearTimeout(timer);
      if (!hasPermissionOpportunity() || !['/home', '/explorers', '/defis'].includes(pathname)) { setShow(false); return; }
      if (permissionDelay() > 0 || isShelveBusy() || document.querySelector('[role="dialog"], .levelup-screen')) {
        setShow(false);
        timer = setTimeout(check, Math.max(1000, permissionDelay()));
        return;
      }
      const permission = checkedPermission ?? await getPushPermission();
      if (cancelled) return;
      checkedPermission = permission;
      if (!['default', 'prompt', 'prompt-with-rationale'].includes(permission)) {
        finishPermissionOpportunity(); setShow(false); return;
      }
      if (!cancelled && permissionDelay() === 0 && !isShelveBusy() && !document.querySelector('[role="dialog"], .levelup-screen')) {
        setShow(['default', 'prompt', 'prompt-with-rationale'].includes(permission));
      }
      if (!cancelled) timer = setTimeout(check, 1000);
    };
    const schedule = () => { checkedPermission = undefined; setShow(false); clearTimeout(timer); timer = setTimeout(check, 1500); };
    window.addEventListener(PERMISSION_ACTIVITY_EVENT, schedule);
    schedule();
    return () => { cancelled = true; clearTimeout(timer); window.removeEventListener(PERMISSION_ACTIVITY_EVENT, schedule); };
  }, [session?.user.id, pathname]);

  const handleEnable = async () => {
    if (permissionDelay() > 0) { setShow(false); return; }
    setLoading(true);
    try {
      const ok = await subscribeToPush();
      if (ok) toast.success(t('map.pushPrompt.successToast'));
      else if (await getPushPermission() === 'granted') toast.error(t('map.pushPrompt.errorToast'));
    } catch {
      if (await getPushPermission() === 'granted') toast.error(t('map.pushPrompt.errorToast'));
    } finally {
      finishPermissionOpportunity();
      setLoading(false);
      handleDismiss();
    }
  };

  const handleDismiss = () => {
    finishPermissionOpportunity();
    localStorage.setItem(STORAGE_KEY, Date.now().toString());
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+112px)] left-4 right-4 z-50 mx-auto max-w-md animate-in slide-in-from-bottom-4">
      <div className="bg-card border border-border rounded-2xl shadow-card p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Bell className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-bold text-foreground text-sm">
              {t('map.pushPrompt.title')}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t('map.pushPrompt.description')}
            </p>
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                onClick={handleEnable}
                disabled={loading}
                className="flex-1"
              >
                {loading ? '…' : t('map.pushPrompt.enable')}
              </Button>
              <Button size="sm" variant="ghost" onClick={handleDismiss} disabled={loading}>
                {t('map.pushPrompt.later')}
              </Button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            disabled={loading}
            className="text-muted-foreground hover:text-foreground p-1"
            aria-label={t('map.pushPrompt.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
