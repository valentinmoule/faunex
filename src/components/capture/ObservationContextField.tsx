import { useTranslation } from 'react-i18next';

export type ObservationContext = 'wild' | 'captive';

export function ObservationContextField({ value, onChange, disabled = false, onPhoto = false }: {
  value: ObservationContext;
  onChange: (value: ObservationContext) => void;
  disabled?: boolean;
  onPhoto?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className={`text-sm font-semibold ${onPhoto ? 'text-primary-foreground' : 'text-foreground'}`}>
        {t('capture.observation.label')}
      </legend>
      <div className="flex flex-wrap gap-2">
        {(['wild', 'captive'] as const).map(context => (
          <button key={context} type="button" aria-pressed={value === context}
            onClick={() => onChange(context)}
            className="game-chip px-3 py-2 text-xs">
            {t(`capture.observation.${context}`)}
          </button>
        ))}
      </div>
      <p className={`text-xs ${onPhoto ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
        {t('capture.observation.hint')}
      </p>
    </fieldset>
  );
}