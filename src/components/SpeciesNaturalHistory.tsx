import { useTranslation } from 'react-i18next';
import { useSpeciesNaturalHistory } from '@/hooks/useSpeciesNaturalHistory';
import { FieldSection } from '@/components/species/FieldNotes';

// Only documented values are shown: a missing rank or measurement hides its
// row, and a lookup failure hides the section instead of an "unavailable" line.
// Classification is visible in a flat grid; measurements describe the species.
export default function SpeciesNaturalHistory({ name, scientificName }: { name: string; scientificName?: string }) {
  const { t, i18n } = useTranslation();
  const { data, isLoading } = useSpeciesNaturalHistory(name, scientificName, true);
  const measurement = (value: string) => value.replace(' to ', '–').replace(/\d+(?:\.\d+)?/g, (n) => Number(n).toLocaleString(i18n.language));
  if (isLoading) return null;
  if (!data) return null;
  if (![data.phylum, data.class_name, data.order_name, data.family, data.measurements?.size, data.measurements?.weight].some(Boolean)) return null;
  return (
    <FieldSection title={t('capture.detail.sections.classification')}>
      <div className="grid grid-cols-2 gap-x-5 gap-y-3">
          {(['phylum', 'class_name', 'order_name', 'family'] as const).map((rank) => {
            const taxon = data[rank];
            if (!taxon) return null;
            return <div key={rank} className="min-w-0"><p className="text-xs text-muted-foreground">{t(`species.naturalHistory.${rank}`)}</p><p className="mt-0.5 text-sm font-medium text-foreground break-words">{t(`species.naturalHistory.taxa.${taxon}`, { defaultValue: taxon })}</p></div>;
          })}
      </div>
      <div className="grid grid-cols-2 gap-5">
        {(['size', 'weight'] as const).map((key) => {
            const metric = data.measurements?.[key];
            if (!metric) return null;
            const suffix = metric.kind === 'range' ? 'Range' : metric.kind === 'estimate' ? 'Estimate' : 'Average';
            return <div key={key} className="pt-3 min-w-0"><p className="text-xs text-muted-foreground">{t(`species.naturalHistory.${key}${suffix}`)}</p><p className="mt-1 text-lg font-display font-bold text-foreground break-words">{measurement(metric.value)}</p></div>;
          })}
      </div>
    </FieldSection>
  );
}
