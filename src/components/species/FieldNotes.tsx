import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Bandeau de repères rapides : colonnes à plat séparées par un filet. */
export function FieldStatStrip({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="field-stats grid divide-x divide-border/70" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it) => (
        <div key={it.label} className="flex min-w-0 flex-col items-center gap-1 px-2 py-1 text-center">
          <span className="text-[10px] font-display font-bold uppercase tracking-wider text-muted-foreground">{it.label}</span>
          <span className="min-w-0 max-w-full text-sm font-display font-extrabold text-foreground">{it.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Titre de section du carnet, texte simple sans icône. */
export function FieldSection({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-display font-bold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Entrée de carnet : libellé fort puis texte courant, filet vert à gauche. */
export function FieldEntry({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field-entry pl-4">
      <p className="text-[11px] font-display font-extrabold uppercase tracking-wider text-primary">{label}</p>
      <p className="mt-1 text-[15px] leading-relaxed text-foreground/85">{children}</p>
    </div>
  );
}

const IUCN = ['LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'EX'] as const;
export function parseIucn(raw?: string | null): (typeof IUCN)[number] | 'DD' | null {
  const m = raw?.trim().toUpperCase().match(/^(LC|NT|VU|EN|CR|EW|EX|DD)\b/);
  return (m?.[1] as (typeof IUCN)[number] | 'DD') ?? null;
}

/** Statut UICN en texte courant (ex. « Préoccupation mineure (LC) »). */
export function IucnScale({ status }: { status?: string | null }) {
  const { t } = useTranslation();
  const code = parseIucn(status);
  const label = code
    ? `${t(`capture.detail.iucn.${code}`)} (${code})`
    : status || t('capture.detail.notSet');
  return <p className="text-sm leading-relaxed text-foreground/85">{label}</p>;
}
