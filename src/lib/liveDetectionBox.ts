/** Convertit une boîte détectée (pixels vidéo) en position d'écran pour une vidéo `object-cover`. */
export interface DetectionBox { originX: number; originY: number; width: number; height: number }
export interface ScreenAnchor { x: number; y: number; width: number }

export function boxToScreenAnchor(
  box: DetectionBox,
  video: { width: number; height: number },
  element: { width: number; height: number },
  opts: { mirrored?: boolean; cssZoom?: number } = {},
): ScreenAnchor | null {
  if (!video.width || !video.height || !element.width || !element.height) return null;
  const scale = Math.max(element.width / video.width, element.height / video.height);
  const offX = (element.width - video.width * scale) / 2;
  const offY = (element.height - video.height * scale) / 2;
  let cx = offX + (box.originX + box.width / 2) * scale;
  let top = offY + box.originY * scale;
  let w = box.width * scale;
  if (opts.mirrored) cx = element.width - cx;
  const z = opts.cssZoom && opts.cssZoom > 1 ? opts.cssZoom : 1;
  if (z > 1) {
    cx = element.width / 2 + (cx - element.width / 2) * z;
    top = element.height / 2 + (top - element.height / 2) * z;
    w *= z;
  }
  return { x: cx, y: top, width: w };
}

/** Classes COCO du détecteur qui correspondent à des animaux. */
export const ANIMAL_LABELS = new Set([
  'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe',
]);
