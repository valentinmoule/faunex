import { useTranslation } from 'react-i18next';

/** Marque discrète et fixe d'une capture shiny (aucune animation : utilisable en grille). */
const ShinyMark = ({ className = '' }: { className?: string }) => {
  const { t } = useTranslation();
  return (
    <span role="img" aria-label={t('capture.reveal.shiny')} data-testid="shiny-mark" className={`shiny-mark ${className}`}>
      ✦
    </span>
  );
};

export default ShinyMark;
