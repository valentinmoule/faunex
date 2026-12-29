/**
 * Mascotte animée Faunex — composants du design system.
 * Même renard feutrine dans 5 scènes, boucle infinie avec pause de 2 s, raccord sans saut.
 * Réutiliser ces exports partout ; ne pas réintroduire d'autres variantes animées.
 */
export { default as foxPhoto } from './fox-photo.webp';
export { default as foxBinoculars } from './fox-binoculars.webp';
export { default as foxCompass } from './fox-compass.webp';
export { default as foxJump } from './fox-jump.webp';
export { default as foxScratch } from './fox-scratch.webp';
/** Réactions du quiz : bandes d'images tirées de fox-jump et fox-scratch, jouées en CSS pour démarrer à l'instant du verdict. */
export { default as foxCheerSprite } from './fox-cheer-sprite.webp';
export { default as foxPuzzledSprite } from './fox-puzzled-sprite.webp';
/** Image fixe : le renard se hisse derrière un bord de carte (« Le saviez-vous ? »), animé en CSS. */
export { default as foxPeek } from './fox-peek.webp';
