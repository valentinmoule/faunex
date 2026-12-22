/** An observation context is an observer hint, never proof of species identity. */
export function observationContextPrompt(context: string | null | undefined): string {
  if (context === 'captive') {
    return 'Contexte déclaré par l’observateur : animal en captivité (parc animalier, zoo, élevage, aquarium, terrarium ou compagnie). Le lieu indique le site de la rencontre, pas la répartition naturelle de l’espèce : ne rejette pas une espèce uniquement parce qu’elle n’est pas indigène à cette région. Vérifie toujours les caractères diagnostiques visibles ; ce contexte ne prouve pas l’identité.';
  }
  if (context === 'wild') {
    return 'Contexte déclaré par l’observateur : animal en milieu sauvage. La localisation est un indice secondaire, jamais une preuve ni un motif de rejet à elle seule ; privilégie les caractères diagnostiques visibles.';
  }
  return 'Contexte sauvage ou captif non renseigné : ne déduis pas que l’animal vit à l’état sauvage et ne rejette pas une espèce uniquement sur sa localisation. Privilégie les caractères diagnostiques visibles.';
}