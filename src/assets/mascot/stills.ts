import { foxPhoto, foxBinoculars, foxCompass, foxJump, foxScratch } from './index';
import photo from './fox-photo-still.webp';
import binoculars from './fox-binoculars-still.webp';
import compass from './fox-compass-still.webp';
import jump from './fox-jump-still.webp';
import scratch from './fox-scratch-still.webp';

/** Première image des scènes originales : aucun décodage de boucle en mouvement réduit. */
const stills = new Map([[foxPhoto, photo], [foxBinoculars, binoculars], [foxCompass, compass], [foxJump, jump], [foxScratch, scratch]]);
export const mascotStill = (src: string) => stills.get(src);