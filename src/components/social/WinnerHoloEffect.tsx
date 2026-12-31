import "@/styles/winner-holo.css";
// Fichier embarqué : une adresse hébergée n'existe pas dans les apps iOS/Android.
import prismUrl from "@/assets/effects/faunex-winner-prism.png";

/**
 * Calque visuel de la carte primée ✦ W.
 * À insérer DANS la carte existante, APRÈS la photo et AVANT l'UI.
 * Ne crée aucun événement : Faunex conserve son interaction actuelle.
 * Le conteneur existant doit avoir position:relative, overflow:hidden,
 * isolation:isolate et border-radius correspondant à la carte.
 */
export function WinnerHoloEffect() {
  return (
    <div className="faunex-winner-holo" aria-hidden="true">
      <img
        className="faunex-winner-holo__prism"
        src={prismUrl}
        alt=""
        draggable={false}
      />
      <span className="faunex-winner-holo__glass-arc" />
      <span className="faunex-winner-holo__glass-edge" />
      <span className="faunex-winner-holo__microfoil" />
      <span className="faunex-winner-holo__rim" />
    </div>
  );
}
