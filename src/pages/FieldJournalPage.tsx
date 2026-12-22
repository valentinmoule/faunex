import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Crown, Lock, Flame, Loader2, TrendingDown, TrendingUp, MapPin, Flag, Compass } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { foxCompass } from '@/assets/mascot';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { RarityBadge } from '@/components/RarityBadge';
import { categoryLineIcon } from '@/components/icons/CategoryIcons';
import { useSpeciesName } from '@/hooks/useSpeciesLocale';
import { thumbUrl } from '@/lib/imageUrl';
import { computeJournalStats, RARITY_RANK, type JournalCapture } from '@/lib/fieldJournal';

const RARITY_VARS = Object.fromEntries(RARITY_RANK.map((r) => [r, `hsl(var(--rarity-${r.replace(/_/g, '-')}))`]));
const CHART_COLORS = ['hsl(var(--primary))', 'hsl(var(--amber))', 'hsl(var(--rarity-rare))', 'hsl(var(--rarity-very-rare))', 'hsl(var(--rarity-special-rare))', 'hsl(var(--muted-foreground))', 'hsl(var(--rarity-uncommon))', 'hsl(var(--rarity-hyper-rare))', 'hsl(var(--rarity-ultra-rare))'];

/** Decorative contours only: this is not a route or a map of the user's movements. */
const TerrainContours = () => (
  <svg aria-hidden="true" className="journal-contours" viewBox="0 0 500 320" fill="none">
    {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d="M-80 240C30 100 90 330 220 200S310-50 470 90 620 60 650-40" transform={`translate(${i * -12} ${i * 18})`} stroke="currentColor" />)}
    <path d="M45 270 115 195 205 238 330 108 438 165" stroke="currentColor" strokeWidth="2" strokeDasharray="5 8" />
    {[[45, 270], [115, 195], [205, 238], [330, 108], [438, 165]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="9" stroke="currentColor" strokeWidth="2" />)}
  </svg>
);

/** Use the same bundled scene, frozen on a canvas for reduced motion. */
const JournalFox = ({ className }: { className: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setStill(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!still) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      const ctx = canvas.current?.getContext('2d');
      if (!ctx || cancelled) return;
      const scale = Math.min(400 / image.width, 400 / image.height);
      ctx.clearRect(0, 0, 400, 400);
      ctx.drawImage(image, (400 - image.width * scale) / 2, (400 - image.height * scale) / 2, image.width * scale, image.height * scale);
    };
    image.src = foxCompass;
    return () => { cancelled = true; };
  }, [still]);
  return still ? <canvas ref={canvas} width={400} height={400} aria-hidden="true" className={className} /> : <img src={foxCompass} alt="" className={className} />;
};

/** Données d'exemple floutées pour les comptes gratuits sans captures. */
const SAMPLE: JournalCapture[] = Array.from({ length: 48 }, (_, i) => ({
  animal_name: ['Rouge-gorge familier', 'Mésange bleue', 'Écureuil roux', 'Lézard des murailles', 'Paon-du-jour', 'Héron cendré'][i % 6] + (i > 5 ? ` ${i}` : ''),
  category: ['Oiseaux', 'Oiseaux', 'Mammifères', 'Reptiles', 'Insectes', 'Oiseaux'][i % 6],
  rarity: RARITY_RANK[i % 4],
  location: ['Bois de Vincennes', 'Parc de Sceaux', 'Forêt de Fontainebleau'][i % 3],
  created_at: new Date(Date.now() - (i * 3 + (i % 2)) * 86_400_000).toISOString(),
}));

const Delta = ({ now, before }: { now: number; before: number }) => {
  if (now === before) return null;
  const up = now > before;
  const Icon = up ? TrendingUp : TrendingDown;
  return <span className={`inline-flex items-center gap-0.5 text-[11px] font-display font-bold ${up ? 'text-primary' : 'text-muted-foreground'}`}><Icon className="h-3 w-3" />{up ? '+' : ''}{now - before}</span>;
};

const FieldJournalPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const uid = session?.user?.id;
  const { isPremium, loading: premiumLoading } = useSubscription(uid);
  const { speciesName } = useSpeciesName();

  const q = useQuery({
    queryKey: ['field-journal', uid],
    enabled: !!uid,
    queryFn: async () => {
      const rows: JournalCapture[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('captures')
          .select('animal_name, category, rarity, location, created_at, image_url')
          .eq('user_id', uid!).eq('status', 'approved').range(from, from + 999);
        if (error) throw error;
        rows.push(...(data as JournalCapture[]));
        if (!data || data.length < 1000) break;
      }
      return rows;
    },
  });

  const locked = !premiumLoading && !isPremium;
  const rows = locked && (q.data?.length ?? 0) === 0 ? SAMPLE : (q.data ?? []);
  const s = useMemo(() => computeJournalStats(rows), [rows]);
  const lang = i18n.language;
  const fmtMonth = (k: string, opts: Intl.DateTimeFormatOptions = { month: 'long' }) => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(lang, opts); };
  const fmtDay = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }); };
  const heatMax = Math.max(1, ...s.heat.map((h) => h.count));
  const weeks = useMemo(() => { const w: typeof s.heat[] = []; for (let i = 0; i < s.heat.length; i += 7) w.push(s.heat.slice(i, i + 7)); return w; }, [s.heat]);
  const rarityTotal = Object.values(s.rarities).reduce((a, b) => a + b, 0) || 1;
  const catTotal = s.categories.reduce((a, c) => a + c.count, 0) || 1;
  const j = (key: string) => t(`premiumFeatures.journal.${key}`);
  const chartMonths = s.months.map((m) => ({ ...m, month: fmtMonth(m.key, { month: 'short' }) }));
  const chartCategories = s.categories.map((c) => ({ ...c, label: t(`bestiary.categoryNames.${c.key}`, { defaultValue: j('otherCategory') }) }));

  return (
    <div className="journal-page min-h-[100dvh] pb-32">
      <PageHeader sticky className="border-b border-border bg-background px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={t('common.back')}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="truncate font-display text-2xl font-bold">{t('premiumFeatures.journal.title')}</h1>
        </div>
      </PageHeader>
      {q.isLoading || premiumLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : q.isError ? (
        <div className="mx-auto max-w-2xl px-6 py-16 text-center"><p className="text-sm text-muted-foreground">{j('loadError')}</p><Button variant="outline" className="mt-4" onClick={() => q.refetch()}>{t('common.retry')}</Button></div>
      ) : s.total === 0 ? (
        <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-12 text-center"><JournalFox className="h-52 w-52 object-contain" /><h2 className="font-display text-xl font-bold">{j('emptyTitle')}</h2><p className="mt-3 max-w-xs text-sm text-muted-foreground">{j('empty')}</p></div>
      ) : (
        <div className="relative mx-auto max-w-2xl space-y-6 px-4 pt-5">
          {locked && (
            <section className="relative overflow-hidden rounded-3xl bg-card p-5 shadow-card">
              <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-amber/30 blur-3xl" />
              <div aria-hidden className="pointer-events-none absolute -bottom-20 -right-10 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
              <div className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-foreground/10 text-foreground"><Lock className="h-5 w-5" /></span>
                <p className="mt-4 font-display text-2xl font-black leading-tight">{t('premiumFeatures.journal.lockedTitle')}</p>
                <p className="mt-2 text-sm text-muted-foreground">{t('premiumFeatures.journal.lockedBody')}</p>
                <Button onClick={() => navigate('/premium')} className="game-button mt-4 h-12 w-full font-display"><Crown className="h-4 w-4" />{t('premiumFeatures.journal.cta')}</Button>
              </div>
            </section>
          )}
          <section className={`journal-cover ${locked && rows === SAMPLE ? 'pointer-events-none select-none blur-[5px]' : ''}`}>
            <TerrainContours />
            <div className="relative z-10 pr-28 sm:pr-44">
              <p className="journal-kicker">{j('expedition')}</p>
              <p className="mt-2 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{j('coverTitle')}</p>
              <p className="mt-3 text-xs opacity-80">{j('lifetime')}</p>
              <p className="mt-1 font-display text-5xl font-extrabold tabular-nums sm:text-6xl">{s.species.toLocaleString(lang)}</p>
              <p className="mt-1 text-sm font-semibold">{t('premiumFeatures.journal.speciesFound', { count: s.species })}</p>
            </div>
            <div className="journal-compass-orbit" aria-hidden="true"><Compass className="h-full w-full" strokeWidth={0.4} /></div>
            <JournalFox className="journal-cover-fox" />
            <div className="journal-cover-totals relative z-10 mt-6 grid grid-cols-3 gap-3 pt-4">
              {([['captures', s.total], ['places', s.places], ['activeDays', s.activeDays]] as const).map(([k,v]) => <div key={k}><p className="font-display text-xl font-extrabold tabular-nums">{v.toLocaleString(lang)}</p><p className="mt-1 text-[11px] leading-tight opacity-80">{j(k)}</p></div>)}
            </div>
          </section>

          <div className={locked ? 'pointer-events-none select-none blur-[5px] opacity-80' : ''} aria-hidden={locked}>
            {/* Ce mois-ci */}
            <section className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-bold capitalize">{fmtMonth(s.thisMonth.key, { month: 'long', year: 'numeric' })}</h2>
                <span className="text-[11px] text-muted-foreground">{t('premiumFeatures.journal.vsLast', { month: fmtMonth(s.lastMonth.key) })}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([['captures', s.thisMonth.captures, s.lastMonth.captures], ['newSpecies', s.thisMonth.newSpecies, s.lastMonth.newSpecies], ['outings', s.thisMonth.days, s.lastMonth.days]] as const).map(([k, v, b]) => (
                  <div key={k} className="journal-paper rounded-2xl p-3">
                    <p className="font-display text-2xl font-black tabular-nums">{v}</p>
                    <p className="text-[11px] font-display font-bold leading-tight text-muted-foreground">{t(`premiumFeatures.journal.${k}`)}</p>
                    <Delta now={v} before={b} />
                  </div>
                ))}
              </div>
              <div className="journal-paper mt-4 p-4 sm:p-5">
                <h3 className="font-display text-sm font-bold">{j('rhythm')}</h3>
                <div role="img" aria-label={j('rhythmDescription')} className="mt-4 h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartMonths} margin={{ top: 8, right: 5, bottom: 0, left: -28 }}>
                      <defs><linearGradient id="journalGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} /><stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.01} /></linearGradient></defs>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 5" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                      <Tooltip contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12 }} />
                      <Area type="monotone" dataKey="captures" name={j('captures')} stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#journalGreen)" isAnimationActive={false} dot={{ r: 3, fill: 'hsl(var(--primary))', strokeWidth: 0 }} />
                      <Area type="monotone" dataKey="newSpecies" name={j('newSpecies')} stroke="hsl(var(--journal-trail))" strokeWidth={2} strokeDasharray="4 4" fill="transparent" isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" />{j('captures')}</span><span className="flex items-center gap-1.5"><span className="journal-trail-key" />{j('newSpecies')}</span></div>
                <details className="mt-3 text-xs text-muted-foreground"><summary className="cursor-pointer">{j('chartData')}</summary><table className="mt-2 w-full text-left"><thead><tr><th>{j('month')}</th><th>{j('captures')}</th><th>{j('newSpecies')}</th></tr></thead><tbody>{chartMonths.map((m) => <tr key={m.key}><td className="py-1">{fmtMonth(m.key)}</td><td>{m.captures}</td><td>{m.newSpecies}</td></tr>)}</tbody></table></details>
              </div>
            </section>

            {/* Records */}
            <section className="mt-6 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('premiumFeatures.journal.records')}</h2>
              {s.rarest && (
                <div className="journal-find journal-paper mt-3">
                  {s.rarest.image_url ? <img src={thumbUrl(s.rarest.image_url, 640, 75)} alt={speciesName(s.rarest.animal_name)} className="journal-find-photo" loading="lazy" /> : <div className="journal-find-placeholder"><Compass className="h-20 w-20 text-primary/30" /></div>}
                  <div className="journal-find-caption">
                    <span className="journal-find-stamp"><Flag className="h-3.5 w-3.5" />{j('rarest')}</span>
                    <p className="mt-3 font-display text-xl font-bold">{speciesName(s.rarest.animal_name)}</p>
                    <div className="mt-1"><RarityBadge rarity={s.rarest.rarity ?? 'common'} plain /></div>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div className="journal-paper rounded-2xl p-3">
                  <p className="flex items-center gap-1 text-[11px] font-display font-bold text-muted-foreground"><Flame className="h-3.5 w-3.5 text-amber" />{t('premiumFeatures.journal.currentStreak')}</p>
                  <p className="font-display text-xl font-black">{t('premiumFeatures.journal.streakDays', { count: s.currentStreak })}</p>
                  <p className="text-[11px] text-muted-foreground">{t('premiumFeatures.journal.recordStreak', { count: s.longestStreak })}</p>
                </div>
                <div className="journal-paper rounded-2xl p-3">
                  <p className="text-[11px] font-display font-bold text-muted-foreground">{t('premiumFeatures.journal.bestDay')}</p>
                  <p className="font-display text-xl font-black">{t('premiumFeatures.journal.speciesN', { count: s.bestDay?.species ?? 0 })}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{s.bestDay ? fmtDay(s.bestDay.date) : '—'}</p>
                </div>
              </div>
            </section>

            {/* Heatmap 26 semaines */}
            <section className="mt-6 space-y-2">
              <h2 className="font-display text-lg font-bold">{j('activity')}</h2>
              <div className="journal-paper p-4">
                <div className="flex gap-[3px]">
                  {weeks.map((w, wi) => (
                    <div key={wi} className="flex flex-1 flex-col gap-[3px]">
                      {w.map((h) => (
                        <span key={h.date} title={`${fmtDay(h.date)} · ${t('premiumFeatures.journal.capturesN', { count: h.count })}`} className={`aspect-square rounded-[3px] ${h.count === 0 ? 'bg-muted' : 'bg-primary'}`} style={h.count ? { opacity: 0.3 + 0.7 * (h.count / heatMax) } : undefined} />
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
                  {t('premiumFeatures.journal.less')}
                  {[0, 0.35, 0.6, 1].map((o) => <span key={o} className={`h-2.5 w-2.5 rounded-[3px] ${o ? 'bg-primary' : 'bg-muted'}`} style={o ? { opacity: o } : undefined} />)}
                  {t('premiumFeatures.journal.more')}
                </div>
              </div>
            </section>

            <section className="mt-7 space-y-3">
              <h2 className="font-display text-lg font-bold">{j('biodiversity')}</h2>
              <div className="journal-paper p-4 sm:p-5">
                <div className="journal-rose mx-auto" role="img" aria-label={j('roseDescription')}>
                  <span className="journal-rose-n" aria-hidden="true">{j('north')}</span>
                  <div className="h-full w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartCategories} dataKey="count" nameKey="label" cx="50%" cy="50%" innerRadius={72} outerRadius={94} startAngle={90} endAngle={-270} paddingAngle={s.categories.length > 1 ? 3 : 0} stroke="none" isAnimationActive={false}>{chartCategories.map((c,i) => <Cell key={c.key} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12 }} /></PieChart></ResponsiveContainer></div>
                  <div className="journal-rose-center"><Compass className="h-6 w-6 text-primary" strokeWidth={1.5} /><p className="mt-1 font-display text-3xl font-extrabold">{s.categories.length}</p><p className="mt-1 max-w-24 text-center text-[11px] text-muted-foreground">{j('categoriesExplored')}</p></div>
                </div>
                <div className="mt-2 space-y-3">
                  {chartCategories.map((c,i) => { const Icon = categoryLineIcon(c.key); const pct = Math.round(c.count / catTotal * 100); return <div key={c.key} className="flex items-center gap-3"><Icon className="h-5 w-5 shrink-0" style={{ color: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="min-w-0 flex-1 text-sm font-semibold">{c.label}</span><span className="font-display text-sm font-bold tabular-nums">{c.count}</span><span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{pct}%</span></div>; })}
                </div>
              </div>
            </section>

            {/* Rareté : barre empilée */}
            <section className="mt-6 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('premiumFeatures.journal.byRarity')}</h2>
              <div className="flex h-4 overflow-hidden rounded-full bg-muted">
                {RARITY_RANK.filter((r) => s.rarities[r]).map((r) => <span key={r} style={{ width: `${(s.rarities[r] / rarityTotal) * 100}%`, background: RARITY_VARS[r] }} />)}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {RARITY_RANK.filter((r) => s.rarities[r]).map((r) => (
                  <div key={r} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: RARITY_VARS[r] }} /><RarityBadge rarity={r} plain /></span>
                    <span className="text-sm font-display font-black tabular-nums">{s.rarities[r]}</span>
                  </div>
                ))}
              </div>
            </section>

            {s.topPlaces.length > 0 && (
              <section className="mt-6 space-y-2">
                <h2 className="font-display text-lg font-bold">{t('premiumFeatures.journal.topPlaces')}</h2>
                <div className="divide-y divide-border/60">
                  {s.topPlaces.map((p, i) => (
                    <div key={p.key} className="flex items-center gap-3 py-2.5">
                      <span className="journal-waypoint" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                      <span className="min-w-0 flex-1 text-sm font-semibold"><MapPin className="mb-1 h-3.5 w-3.5 text-primary" />{p.key}</span>
                      <span className="text-right"><span className="block text-sm font-display font-black tabular-nums">{t('premiumFeatures.journal.speciesN', { count: p.count })}</span><span className="block text-[10.5px] text-muted-foreground">{t('premiumFeatures.journal.capturesN', { count: p.captures })}</span></span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

        </div>
      )}
    </div>
  );
};

export default FieldJournalPage;
