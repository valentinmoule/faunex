import { getPaddleEnvironment } from "@/lib/paddle";
import { useTranslation } from "react-i18next";

export function PaymentTestModeBanner() {
  const { t } = useTranslation();
  if (getPaddleEnvironment() !== "sandbox") return null;

  return (
    <div className="w-full border-b border-amber/30 bg-amber/15 px-4 py-2 text-center text-xs text-foreground">
      {t('map.paymentTestMode.banner')}{" "}
      <a
        href="https://docs.lovable.dev/features/payments#test-and-live-environments"
        target="_blank"
        rel="noopener noreferrer"
        className="underline font-medium"
      >
        {t('map.paymentTestMode.learnMore')}
      </a>
    </div>
  );
}
