import { useEffect, useRef, useState, type RefObject } from 'react';
import { ANIMAL_LABELS, boxToScreenAnchor, type ScreenAnchor } from '@/lib/liveDetectionBox';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';
/** ~2,5 analyses par seconde : assez pour suivre, sans chauffer le téléphone. */
const INTERVAL_MS = 400;
const MIN_SCORE = 0.45;

type Detector = { detectForVideo: (v: HTMLVideoElement, t: number) => { detections: { categories: { categoryName: string; score: number }[]; boundingBox?: { originX: number; originY: number; width: number; height: number } }[] }; close: () => void };
let detectorPromise: Promise<Detector | null> | null = null;

function loadDetector(): Promise<Detector | null> {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      try {
        const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision');
        const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
        const make = (delegate: 'GPU' | 'CPU') => ObjectDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO', scoreThreshold: MIN_SCORE, maxResults: 3,
        });
        return (await make('GPU').catch(() => make('CPU'))) as unknown as Detector;
      } catch (e) {
        console.warn('[live-detection] indisponible', e);
        detectorPromise = null;
        return null;
      }
    })();
  }
  return detectorPromise;
}

/** Détecte un animal dans le viseur, entièrement sur l'appareil (aucune image envoyée). */
export function useLiveAnimalDetection(
  videoRef: RefObject<HTMLVideoElement>,
  enabled: boolean,
  opts: { mirrored?: boolean; cssZoom?: number } = {},
): ScreenAnchor | null {
  const [anchor, setAnchor] = useState<ScreenAnchor | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    if (!enabled) { setAnchor(null); return; }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let misses = 0;

    const tick = async () => {
      if (cancelled) return;
      const detector = await loadDetector();
      const video = videoRef.current;
      if (cancelled || !detector) return;
      if (video && document.visibilityState === 'visible' && video.readyState >= 2 && video.videoWidth) {
        try {
          const res = detector.detectForVideo(video, performance.now());
          const best = res.detections
            .filter((d) => d.boundingBox && d.categories.some((c) => ANIMAL_LABELS.has(c.categoryName)))
            .sort((a, b) => (b.boundingBox!.width * b.boundingBox!.height) - (a.boundingBox!.width * a.boundingBox!.height))[0];
          const rect = video.getBoundingClientRect();
          const next = best ? boxToScreenAnchor(best.boundingBox!, { width: video.videoWidth, height: video.videoHeight }, { width: rect.width, height: rect.height }, optsRef.current) : null;
          if (next) { misses = 0; setAnchor(next); }
          else if (++misses >= 2) setAnchor(null); // tolère une image ratée sans clignoter
        } catch { /* image ignorée */ }
      }
      timer = setTimeout(tick, INTERVAL_MS);
    };
    tick();
    return () => { cancelled = true; if (timer) clearTimeout(timer); setAnchor(null); };
  }, [enabled, videoRef]);

  return anchor;
}
