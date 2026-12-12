/**
 * Durée maximale d'un appel de vision avant l'arrêt local.
 *
 * Le premier essai ne doit pas être interrompu à 28 s : son issue deviendrait
 * inconnue et une relance automatique pourrait facturer deux générations.
 * Le budget global de 75 s borne toujours l'ensemble de la phase IA.
 */
export const identificationAttemptTimeoutMs = () => 45_000;
