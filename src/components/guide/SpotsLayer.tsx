import { useEffect } from 'react';
import { Circle, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { GuideSpot } from '@/lib/localGuide';

/** Coins où une espèce a été vue : taches douces et arrondies, jamais une position exacte. */
export const SpotsLayer = ({ points, km }: { points: GuideSpot[]; km: number }) => {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    map.flyToBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])).pad(0.35), { duration: 0.9, maxZoom: 12 });
  }, [points, map]);
  return (
    <>
      {points.map((p) => (
        <span key={`${p.lat},${p.lng}`}>
          {/* Zone réelle (arrondie), puis un halo de taille fixe pour rester visible de loin. */}
          <Circle center={[p.lat, p.lng]} radius={km * 1000} interactive={false} stroke={false} fillOpacity={0.22} className="guide-spot-area" />
          <CircleMarker center={[p.lat, p.lng]} radius={18} interactive={false} stroke={false} fillOpacity={Math.min(0.62, 0.34 + 0.07 * p.n)} className="guide-spot" />
          <CircleMarker center={[p.lat, p.lng]} radius={4.5} interactive={false} weight={2} color="#fff" fillOpacity={1} className="guide-spot-core" />
        </span>
      ))}
    </>
  );
};
