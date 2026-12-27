import { useTranslation } from 'react-i18next';
import { useHeaderProfile } from '@/hooks/useHeaderData';
import { useAuth } from '@/contexts/AuthContext';
import { ProfileButton } from '@/components/ProfileDrawer';
import { formatHeaderXp, headerXpTotals } from '@/lib/headerXp';
import { useCountUp } from '@/hooks/useCountUp';

/** Avatar entouré de l'anneau de progression XP, badge de niveau incrusté, XP à côté. */
export default function HeaderLevelPill() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const uid = session?.user?.id;
  const { data } = useHeaderProfile(uid);
  const level = data?.level ?? 1;
  const xp = data?.xp ?? 0;
  const next = Math.max(1, data?.xp_to_next ?? 1);
  const pct = Math.min(1, xp / next);
  const totals = headerXpTotals(level, xp, next);
  // Un gain d'XP fait défiler le total et allume brièvement l'anneau : l'action et la progression restent liées.
  const { shown, gains } = useCountUp(data ? totals.total : null, uid);
  if (!data) return <ProfileButton className="-ml-0.5" />;
  const locale = i18n.resolvedLanguage || i18n.language;
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative h-12 w-12 shrink-0">
        {gains > 0 && <span key={gains} aria-hidden className="header-xp-ring-glow" />}
        <svg viewBox="0 0 48 48" aria-hidden className="pointer-events-none absolute inset-0 h-12 w-12 -rotate-90">
          <circle cx="24" cy="24" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
          <circle cx="24" cy="24" r={r} fill="none" stroke="hsl(var(--primary))" strokeWidth="3" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-[stroke-dashoffset] duration-700" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center"><ProfileButton /></div>
        <span aria-hidden className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[10px] font-display font-extrabold leading-none text-primary-foreground">{level}</span>
      </div>
      <div className="leading-tight" aria-label={t('header.levelAria', { level, xp: totals.total, next: totals.target })}>
        <p className="text-[11px] font-display font-bold uppercase tracking-wide text-muted-foreground">{t('header.level', { level })}</p>
        <p className="whitespace-nowrap text-[12px] font-display font-extrabold tabular-nums text-foreground"><span key={gains} className={gains ? 'header-xp-gain inline-block' : 'inline-block'}>{formatHeaderXp(shown ?? totals.total, locale)}</span><span className="text-muted-foreground font-bold"> / {formatHeaderXp(totals.target, locale)} XP</span></p>
      </div>
    </div>
  );
}
