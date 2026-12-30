import { useState, useRef, useEffect, Fragment } from 'react';
import { avatarFallbackStyle } from '@/lib/avatarPalette';
import { SubPageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Pencil, KeyRound, Share2, Scale, LogOut, Trash2, Loader2, Camera, Check, X, ChevronRight, Mail, Lock, Bell, Crown, MessageCircle, Volume2, Leaf } from 'lucide-react';
import { useSeasonJournalPref } from '@/hooks/useSeasonJournalPref';
import { playSfx, setSfxEnabled, sfxEnabled } from '@/lib/sfx';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

import { isPushSupported, subscribeToPush, unsubscribeFromPush, hasActivePushSubscription } from '@/lib/pushNotifications';
import { useAvatarCrop } from '@/hooks/useAvatarCrop';
import AvatarCropDialog from '@/components/AvatarCropDialog';
import { useTranslation } from 'react-i18next';
import { useAppLocale } from '@/hooks/useAppLocale';
import { Languages, Users } from 'lucide-react';
import { shareOrigin } from '@/lib/authRedirect';
import { shareContent } from '@/lib/share';
import { canManageFamily, readFamily } from '@/lib/family';
import { COMMUNITY_BADGE_XP, joinDiscordCommunity } from '@/lib/discordCommunity';

interface SettingsProps {
  profile: {
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
  };
  onProfileUpdate: (updates: { display_name?: string; username?: string; avatar_url?: string }) => void;
}

const SettingsPage = () => {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  
  const [sounds, setSounds] = useState(sfxEnabled);
  const { shown: seasonJournal, setShown: setSeasonJournal } = useSeasonJournalPref(session?.user?.id);
  const [section, setSection] = useState<'menu' | 'edit' | 'notifications' | 'delete' | 'language'>('menu');
  const { t } = useTranslation();
  const { locale, isAuto, changeLocale } = useAppLocale();
  const [profile, setProfile] = useState<{ display_name: string; username: string; avatar_url: string | null; bio: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [familyOwner, setFamilyOwner] = useState(false);
  useEffect(() => {
    let cancelled=false;
    setFamilyOwner(false);
    if(session?.user) supabase.rpc('my_family').then(({data,error})=>{
      if(!cancelled) setFamilyOwner(!error && canManageFamily(readFamily(data),session.user.id));
    });
    return ()=>{cancelled=true;};
  },[session?.user.id]);

  // Edit profile state
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);
  const avatarCrop = useAvatarCrop(session?.user.id, (avatarUrl) => {
    setProfile(prev => prev ? { ...prev, avatar_url: avatarUrl } : prev);
  });
  const uploadingAvatar = avatarCrop.busy;
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Delete state
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Marketing emails
  const [marketingEmails, setMarketingEmails] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);
  const [defaultShare, setDefaultShare] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  // Granular notification preferences
  type NotifPrefs = {
    notify_email_likes: boolean;
    notify_email_comments: boolean;
    notify_email_follows: boolean;
    notify_push_likes: boolean;
    notify_push_comments: boolean;
    notify_push_follows: boolean;
    notify_push_seasons: boolean;
  };
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({
    notify_email_likes: true,
    notify_email_comments: true,
    notify_email_follows: true,
    notify_push_likes: true,
    notify_push_comments: true,
    notify_push_follows: true,
    notify_push_seasons: true,
  });

  useEffect(() => {
    hasActivePushSubscription().then(setPushEnabled);
  }, []);

  // Fetch profile on mount
  useEffect(() => {
    if (!session?.user) return;
    supabase.rpc('get_my_profile').then(({ data }) => {
      if (data) {
        const d: any = data;
        setProfile({ display_name: d.display_name || '', username: d.username || '', avatar_url: d.avatar_url, bio: d.bio || null });
        setEditUsername(d.username || '');
        setEditBio(d.bio || '');
        setMarketingEmails(d.marketing_emails ?? true);
        setIsPrivate(d.is_private ?? false);
        setDefaultShare(d.default_share_captures ?? true);
        setNotifPrefs({
          notify_email_likes: d.notify_email_likes ?? true,
          notify_email_comments: d.notify_email_comments ?? true,
          notify_email_follows: d.notify_email_follows ?? true,
          notify_push_likes: d.notify_push_likes ?? true,
          notify_push_comments: d.notify_push_comments ?? true,
          notify_push_follows: d.notify_push_follows ?? true,
          notify_push_seasons: d.notify_push_seasons ?? true,
        });
      }
      setLoading(false);
    });
  }, [session]);

  const toggleNotifPref = async (key: keyof NotifPrefs) => {
    const newVal = !notifPrefs[key];
    setNotifPrefs(prev => ({ ...prev, [key]: newVal }));
    if (session?.user) {
      await supabase.from('profiles').update({ [key]: newVal } as any).eq('user_id', session.user.id);
    }
  };

  const handleSaveProfile = async () => {
    if (!session?.user) return;
    // Un seul identifiant : le pseudo sert aussi de nom affiché.
    const cleanUsername = editUsername.trim().replace(/^@/, '');
    if (cleanUsername.length < 3) { toast.error(t('profile.settings.errors.emptyName')); return; }
    if (!/^[a-zA-Z0-9_]+$/.test(cleanUsername)) { toast.error(t('auth.completeProfile.toasts.invalidChars')); return; }
    const trimmedName = cleanUsername;
    const { data: taken } = await supabase.from('profiles').select('id').eq('username', `@${cleanUsername}`).neq('user_id', session.user.id).maybeSingle();
    if (taken) { toast.error(t('auth.completeProfile.toasts.usernameTaken')); return; }
    setSaving(true);
    const trimmedBio = editBio.trim();
    const { error } = await supabase.from('profiles').update({ display_name: trimmedName, username: `@${cleanUsername}`, bio: trimmedBio || null }).eq('user_id', session.user.id);
    if (error) toast.error(t('profile.settings.errors.saveError'));
    else {
      setProfile(prev => prev ? { ...prev, display_name: trimmedName, username: `@${cleanUsername}`, bio: trimmedBio || null } : prev);
      toast.success(t('profile.settings.success.profileUpdated'));
      setSection('menu');
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (!oldPassword) { toast.error(t('profile.settings.errors.enterOldPassword')); return; }
    if (newPassword.length < 6) { toast.error(t('profile.settings.errors.passwordTooShort')); return; }
    if (newPassword !== confirmPassword) { toast.error(t('profile.settings.errors.passwordMismatch')); return; }
    setChangingPassword(true);
    // Verify old password by re-signing in
    const email = session?.user?.email;
    if (!email) { toast.error(t('profile.settings.errors.emailNotFound')); setChangingPassword(false); return; }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: oldPassword });
    if (signInError) {
      toast.error(t('profile.settings.errors.wrongOldPassword'));
      setChangingPassword(false);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) toast.error(error.message);
    else {
      toast.success(t('profile.settings.success.passwordChanged'));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSection('menu');
    }
    setChangingPassword(false);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'SUPPRIMER') { toast.error(t('profile.settings.errors.typeToConfirm')); return; }
    setDeleting(true);
    // Delete user data then sign out
    if (session?.user) {
      await supabase.from('captures').delete().eq('user_id', session.user.id);
      await supabase.from('profiles').delete().eq('user_id', session.user.id);
      await supabase.from('explorer_follows').delete().eq('follower_id', session.user.id);
    }
    await signOut();
    toast.success(t('profile.settings.success.accountDeleted'));
    navigate('/auth');
  };

  const handleShare = async () => {
    const username = profile?.username?.replace(/^@/, '') || session?.user?.id;
    const shareUrl = `${shareOrigin()}/u/${username}`;
    const result = await shareContent({
      title: t('profile.settings.share.title'),
      text: t('profile.settings.share.text'),
      url: shareUrl,
    });
    if (result === 'copied') {
      toast.success(t('profile.settings.success.linkCopied'));
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background pb-24">
      {avatarCrop.photo && <AvatarCropDialog photo={avatarCrop.photo} onCancel={avatarCrop.cancel} onSave={avatarCrop.save} />}
      <SubPageHeader title={<>{section === 'menu' && t('settings.title')}
            {section === 'edit' && t('settings.editProfile')}
            {section === 'notifications' && t('settings.notifications')}
            {section === 'delete' && t('settings.deleteAccount')}
            {section === 'language' && t('language.title')}</>} onBack={() => section === 'menu' ? navigate('/home?profile=1') : setSection('menu')} backLabel={t('common.back')} />

      <div className="max-w-lg mx-auto px-4 pt-4">
        {section === 'menu' && (
          <div className="space-y-1">

            <MenuItem icon={<Crown className="w-5 h-5" />} label={t('settings.premium')} onClick={() => navigate('/premium')} />
            {familyOwner && <MenuItem icon={<Users className="w-5 h-5" />} label={t('family.title')} onClick={() => navigate('/family')} />}
            <MenuItem icon={<Pencil className="w-5 h-5" />} label={t('settings.editProfile')} onClick={() => setSection('edit')} />
            <MenuItem icon={<Bell className="w-5 h-5" />} label={t('settings.notifications')} onClick={() => setSection('notifications')} />
            <MenuItem icon={<Share2 className="w-5 h-5" />} label={t('settings.shareProfile')} onClick={handleShare} />
            <MenuItem icon={<Languages className="w-5 h-5" />} label={t('language.title')} onClick={() => setSection('language')} />
            <MenuItem icon={<MessageCircle className="w-5 h-5" />} label={t('settings.discord')} onClick={async () => {
              try {
                if (await joinDiscordCommunity()) {
                }
              } catch {
                // Opening Discord remains available even when the reward request fails.
              }
            }} />
            <MenuItem icon={<Scale className="w-5 h-5" />} label={t('settings.legal')} onClick={() => navigate('/legal')} />
            <MenuItem icon={<Lock className="w-5 h-5" />} label={t('settings.privacy')} onClick={() => navigate('/confidentialite')} />
            <div className="pt-4 space-y-1">
              <MenuItem icon={<LogOut className="w-5 h-5 text-destructive" />} label={t('settings.signOut')} onClick={async () => { await signOut(); toast.success(t('settings.signedOut')); }} destructive />
              <MenuItem icon={<Trash2 className="w-5 h-5 text-destructive" />} label={t('settings.deleteMyAccount')} onClick={() => setSection('delete')} destructive />
            </div>
          </div>
        )}

        {section === 'language' && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground font-body px-1 pb-2">{t('language.subtitle')}</p>
            {([
              { value: 'auto' as const, label: t('language.auto'), active: isAuto },
              { value: 'fr' as const, label: t('language.fr'), active: !isAuto && locale === 'fr' },
              { value: 'en' as const, label: t('language.en'), active: !isAuto && locale === 'en' },
            ]).map(opt => (
              <button
                key={opt.value}
                onClick={() => { changeLocale(opt.value); toast.success(t('language.updated')); }}
                className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl transition-colors ${opt.active ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-muted hover:bg-muted/70'}`}
              >
                <span className="text-sm font-display font-semibold text-foreground">{opt.label}</span>
                {opt.active && <Check className="w-4 h-4 text-primary" />}
              </button>
            ))}
          </div>
        )}

        {section === 'edit' && profile && (
          <div className="space-y-6">
            {/* Avatar */}
            <div className="flex justify-center">
              <input ref={fileInputRef} type="file" accept="image/*,.heic,.heif" onChange={avatarCrop.select} className="hidden" />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                style={avatarFallbackStyle(profile.display_name || profile.username, { border: true })}
                className="relative w-24 h-24 rounded-full flex items-center justify-center text-3xl font-display font-bold border-2 border-primary/30 overflow-hidden group"
              >
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={t('profile.settings.avatarAlt')} className="w-full h-full object-cover" />
                ) : (
                  <span>{(profile.display_name || profile.username || '?').charAt(0).toUpperCase()}</span>
                )}
                <div className="absolute inset-0 bg-foreground/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  {uploadingAvatar ? <Loader2 className="w-5 h-5 text-primary-foreground animate-spin" /> : <Camera className="w-5 h-5 text-primary-foreground" />}
                </div>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-display font-semibold text-muted-foreground mb-1 block">{t('profile.settings.username')}</label>
                <input type="text" value={editUsername} onChange={e => setEditUsername(e.target.value)} maxLength={30} placeholder={t('profile.settings.usernamePlaceholder')} className="game-input w-full px-4 py-3 bg-muted rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-body" />
              </div>
              <div>
                <label className="text-xs font-display font-semibold text-muted-foreground mb-1 block">{t('profile.settings.bio')}</label>
                <textarea value={editBio} onChange={e => setEditBio(e.target.value)} maxLength={150} rows={3} placeholder={t('profile.settings.bioPlaceholder')} className="game-input w-full px-4 py-3 bg-muted rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-body resize-none" />
                <p className="text-[10px] text-muted-foreground text-right mt-0.5">{t('profile.settings.bioCounter', { count: editBio.length })}</p>
              </div>

              {/* Private account toggle */}
              <div className="flex items-center justify-between px-4 py-3 bg-muted rounded-xl">
                <div>
                  <span className="text-sm font-display font-semibold text-foreground flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> {t('profile.settings.privateAccount.label')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{t('profile.settings.privateAccount.hint')}</span>
                </div>
                <button
                  onClick={async () => {
                    const newVal = !isPrivate;
                    setIsPrivate(newVal);
                    if (session?.user) {
                      await supabase.from('profiles').update({ is_private: newVal } as any).eq('user_id', session.user.id);
                      toast.success(newVal ? t('profile.settings.privateAccount.enabled') : t('profile.settings.privateAccount.disabled'));
                    }
                  }}
                  className={`game-switch relative w-11 h-6 rounded-full transition-colors ${isPrivate ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                >
                  <span className={`game-switch-thumb absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${isPrivate ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Default share captures toggle */}
              <div className="flex items-center justify-between px-4 py-3 bg-muted rounded-xl">
                <div className="pr-3">
                  <span className="text-sm font-display font-semibold text-foreground flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" /> {t('profile.settings.defaultShare.label')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{t('profile.settings.defaultShare.hint')}</span>
                </div>
                <button
                  onClick={async () => {
                    const newVal = !defaultShare;
                    setDefaultShare(newVal);
                    if (session?.user) {
                      await supabase.from('profiles').update({ default_share_captures: newVal } as any).eq('user_id', session.user.id);
                      toast.success(newVal ? t('profile.settings.defaultShare.enabled') : t('profile.settings.defaultShare.disabled'));
                    }
                  }}
                  className={`game-switch relative w-11 h-6 rounded-full transition-colors shrink-0 ${defaultShare ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                >
                  <span className={`game-switch-thumb absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${defaultShare ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between px-4 py-3 bg-muted rounded-xl">
                <span id="settings-sounds" className="text-sm font-display font-semibold text-foreground flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" /> {t('settings.sounds')}
                </span>
                <button
                  aria-pressed={sounds}
                  aria-labelledby="settings-sounds"
                  onClick={() => { const next = !sounds; setSfxEnabled(next); setSounds(next); if (next) playSfx('claim'); }}
                  className={`game-switch relative w-11 h-6 rounded-full transition-colors shrink-0 ${sounds ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                >
                  <span className={`game-switch-thumb absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${sounds ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between px-4 py-3 bg-muted rounded-xl">
                <span id="settings-season-journal" className="text-sm font-display font-semibold text-foreground flex items-center gap-1.5">
                  <Leaf className="w-3.5 h-3.5" /> {t('settings.seasonJournal')}
                </span>
                <button
                  aria-pressed={(seasonJournal ?? true)}
                  aria-labelledby="settings-season-journal"
                  onClick={async () => {
                    if (seasonJournal === undefined) return;
                    if (!(await setSeasonJournal(!seasonJournal))) toast.error(t('profile.settings.errors.saveError'));
                  }}
                  className={`game-switch relative w-11 h-6 rounded-full transition-colors shrink-0 ${(seasonJournal ?? true) ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                >
                  <span className={`game-switch-thumb absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${(seasonJournal ?? true) ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>

            <Button
              onClick={handleSaveProfile}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-primary-foreground font-display text-sm font-semibold disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {t('profile.settings.save')}
            </Button>

            {/* Password */}
            <div className="pt-2 space-y-3 border-t border-border">
              <div className="flex items-center gap-1.5 pt-4">
                <KeyRound className="w-4 h-4 text-foreground" />
                <span className="text-sm font-display font-semibold text-foreground">{t('settings.changePassword')}</span>
              </div>
              <p className="text-[11px] text-muted-foreground -mt-1">{t('profile.settings.password.intro')}</p>
              <div>
                <label className="text-xs font-display font-semibold text-muted-foreground mb-1 block">{t('profile.settings.password.old')}</label>
                <input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} className="game-input w-full px-4 py-3 bg-muted rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-body" />
              </div>
              <div>
                <label className="text-xs font-display font-semibold text-muted-foreground mb-1 block">{t('profile.settings.password.new')}</label>
                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="game-input w-full px-4 py-3 bg-muted rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-body" />
              </div>
              <div>
                <label className="text-xs font-display font-semibold text-muted-foreground mb-1 block">{t('profile.settings.password.confirm')}</label>
                <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="game-input w-full px-4 py-3 bg-muted rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 font-body" />
              </div>
              <Button variant="secondary"
                onClick={handleChangePassword}
                disabled={changingPassword}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-muted text-foreground font-display text-sm font-semibold disabled:opacity-50"
              >
                {changingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                {t('profile.settings.password.submit')}
              </Button>
            </div>
          </div>
        )}

        {section === 'notifications' && (
          <div className="space-y-3">
            {/* Marketing emails toggle */}
            <div className="flex items-center justify-between px-4 py-3 bg-muted rounded-xl">
              <div>
                <span className="text-sm font-display font-semibold text-foreground block">{t('profile.settings.marketingEmails.label')}</span>
                <span className="text-[11px] text-muted-foreground">{t('profile.settings.marketingEmails.hint')}</span>
              </div>
              <button
                onClick={async () => {
                  const newVal = !marketingEmails;
                  setMarketingEmails(newVal);
                  if (session?.user) {
                    await supabase.from('profiles').update({ marketing_emails: newVal } as any).eq('user_id', session.user.id);
                    toast.success(newVal ? t('profile.settings.marketingEmails.enabled') : t('profile.settings.marketingEmails.disabled'));
                  }
                }}
                className={`game-switch relative w-11 h-6 rounded-full transition-colors ${marketingEmails ? 'bg-primary' : 'bg-muted-foreground/30'}`}
              >
                <span className={`game-switch-thumb absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${marketingEmails ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Push notifications toggle */}
            {isPushSupported() && (
              <div className="flex items-center justify-between px-4 py-3 bg-muted rounded-xl">
                <div>
                  <span className="text-sm font-display font-semibold text-foreground flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5" /> {t('profile.settings.push.label')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{t('profile.settings.push.hint')}</span>
                </div>
                <button
                  disabled={pushBusy}
                  onClick={async () => {
                    setPushBusy(true);
                    if (pushEnabled) {
                      await unsubscribeFromPush();
                      setPushEnabled(false);
                      toast.success(t('profile.settings.push.disabled'));
                    } else {
                      const ok = await subscribeToPush();
                      setPushEnabled(ok);
                      toast[ok ? 'success' : 'error'](ok ? t('profile.settings.push.enabled') : t('profile.settings.push.denied'));
                    }
                    setPushBusy(false);
                  }}
                  className={`game-switch relative w-11 h-6 rounded-full transition-colors ${pushEnabled ? 'bg-primary' : 'bg-muted-foreground/30'} disabled:opacity-50`}
                >
                  <span className={`game-switch-thumb absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${pushEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            )}

            {/* Granular notification preferences */}
            <div className="bg-muted rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-foreground" />
                <span className="text-sm font-display font-semibold text-foreground">{t('profile.settings.notifications.title')}</span>
              </div>
              <p className="text-[11px] text-muted-foreground -mt-1">{t('profile.settings.notifications.subtitle')}</p>

              <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-3 items-center pt-1">
                <span></span>
                <span className="text-[11px] font-display font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1 justify-center"><Mail className="w-3 h-3" /> {t('profile.settings.notifications.email')}</span>
                <span className="text-[11px] font-display font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1 justify-center"><Bell className="w-3 h-3" /> {t('profile.settings.notifications.push')}</span>

                {([
                  { label: t('profile.settings.notifications.likes'), emailKey: 'notify_email_likes', pushKey: 'notify_push_likes' },
                  { label: t('profile.settings.notifications.comments'), emailKey: 'notify_email_comments', pushKey: 'notify_push_comments' },
                  { label: t('profile.settings.notifications.follows'), emailKey: 'notify_email_follows', pushKey: 'notify_push_follows' },
                ] as const).map(({ label, emailKey, pushKey }) => (
                  <Fragment key={label}>
                    <span className="text-sm text-foreground font-body">{label}</span>
                    <div className="flex justify-center"><NotifToggle on={notifPrefs[emailKey]} onClick={() => toggleNotifPref(emailKey)} /></div>
                    <div className="flex justify-center"><NotifToggle on={notifPrefs[pushKey]} onClick={() => toggleNotifPref(pushKey)} /></div>
                  </Fragment>
                ))}
                {/* Journal des saisons : une notification par mois, en push uniquement. */}
                <span className="text-sm text-foreground font-body">{t('profile.settings.notifications.seasons')}<span className="block text-[11px] text-muted-foreground">{t('profile.settings.notifications.seasonsHint')}</span></span>
                <span aria-hidden="true"></span>
                <div className="flex justify-center" data-testid="notif-push-seasons"><NotifToggle on={notifPrefs.notify_push_seasons} onClick={() => toggleNotifPref('notify_push_seasons')} /></div>
              </div>

              {!pushEnabled && (
                <p className="text-[11px] text-muted-foreground pt-1">
                  {t('profile.settings.push.enableHint')}
                </p>
              )}
            </div>
          </div>
        )}


        {section === 'delete' && (
          <div className="space-y-4">
            <div className="bg-destructive/10 rounded-xl p-4 border border-destructive/20">
              <p className="text-sm text-destructive font-display font-semibold mb-2">{t('profile.settings.delete.warningTitle')}</p>
              <p className="text-xs text-muted-foreground font-body">
                {t('profile.settings.delete.warningText')}
              </p>
            </div>
            <div>
              <label className="text-xs font-display font-semibold text-muted-foreground mb-1 block">
                {t('profile.settings.delete.confirmLabel', { word: 'SUPPRIMER' })}
              </label>
              <input
                type="text"
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder={t('profile.settings.delete.placeholder')}
                className="game-input w-full px-4 py-3 bg-muted rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-destructive/30 font-body"
              />
            </div>
            <button
              onClick={handleDeleteAccount}
              disabled={deleting || deleteConfirm !== 'SUPPRIMER'}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-destructive text-destructive-foreground font-display text-sm font-semibold disabled:opacity-50"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {t('profile.settings.delete.submit')}
            </button>
          </div>
        )}
      </div>
    </main>
  );
};

const MenuItem = ({ icon, label, onClick, destructive }: { icon: React.ReactNode; label: string; onClick: () => void; destructive?: boolean }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-colors ${
      destructive
        ? 'text-destructive hover:bg-destructive/10'
        : 'text-foreground hover:bg-muted'
    }`}
  >
    {icon}
    <span className="flex-1 text-left text-sm font-display font-semibold">{label}</span>
    <ChevronRight className={`w-4 h-4 ${destructive ? 'text-destructive/50' : 'text-muted-foreground'}`} />
  </button>
);

const NotifToggle = ({ on, onClick, label }: { on: boolean; onClick: () => void; label?: string }) => (
  <button
    onClick={onClick}
    aria-pressed={on}
    aria-labelledby={label}
    className={`relative w-10 h-5.5 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-muted-foreground/30'}`}
    style={{ width: '2.5rem', height: '1.375rem' }}
  >
    <span className={`absolute top-0.5 left-0.5 w-[1rem] h-[1rem] rounded-full bg-card shadow transition-transform ${on ? 'translate-x-[1.125rem]' : 'translate-x-0'}`} />
  </button>
);

export default SettingsPage;
