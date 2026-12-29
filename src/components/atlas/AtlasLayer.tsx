import { useEffect, useState } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type * as maplibregl from 'maplibre-gl';
import { atlasQueryBounds, atlasSizeForZoom, cellsToGeoJSON, fetchAtlasCells, type AtlasBounds } from '@/lib/atlas';

export const ATLAS_FILL_LAYER = 'fx-atlas-fill';
const SOURCE = 'fx-atlas';
const LABEL_SOURCE = 'fx-atlas-labels';
const LAYERS = [ATLAS_FILL_LAYER, 'fx-atlas-edge', 'fx-atlas-fresh', 'fx-atlas-mine', 'fx-atlas-count'];
const EMPTY = { type: 'FeatureCollection' as const, features: [] };

/** Du papier pâle (une espèce) au vert forêt profond (inventaire riche) : mêmes teintes que la carte. */
export const ATLAS_RAMP: [number, string][] = [
  [1, '#e3efd6'],
  [5, '#bcdcab'],
  [15, '#86bf7f'],
  [40, '#4c9a5c'],
  [100, '#256b3c'],
];

const ensureLayers = (gl: maplibregl.Map) => {
  if (gl.getSource(SOURCE)) return;
  const before = gl.getLayer('fx-water-name') ? 'fx-water-name' : undefined;
  gl.addSource(SOURCE, { type: 'geojson', data: EMPTY });
  gl.addSource(LABEL_SOURCE, { type: 'geojson', data: EMPTY });
  gl.addLayer({
    id: ATLAS_FILL_LAYER, type: 'fill', source: SOURCE,
    paint: {
      'fill-color': ['interpolate', ['linear'], ['get', 'species'], ...ATLAS_RAMP.flat()] as never,
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.82, 11, 0.7, 14, 0.5],
    },
  }, before);
  gl.addLayer({ id: 'fx-atlas-edge', type: 'line', source: SOURCE, paint: { 'line-color': '#fbf8f1', 'line-width': 2 } }, before);
  gl.addLayer({ id: 'fx-atlas-fresh', type: 'line', source: SOURCE, filter: ['==', ['get', 'fresh'], 1], paint: { 'line-color': '#ffffff', 'line-width': 4, 'line-blur': 3, 'line-offset': 2 } }, before);
  gl.addLayer({ id: 'fx-atlas-mine', type: 'line', source: SOURCE, filter: ['>', ['get', 'mine'], 0], paint: { 'line-color': '#1f5a33', 'line-width': 1.6, 'line-offset': 2.5 } }, before);
  gl.addLayer({
    id: 'fx-atlas-count', type: 'symbol', source: LABEL_SOURCE,
    layout: { 'text-field': ['to-string', ['get', 'species']], 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-allow-overlap': true },
    paint: { 'text-color': ['case', ['>=', ['get', 'species'], 15], '#ffffff', '#1f4d2c'] },
  });
};

const readBounds = (map: L.Map): AtlasBounds => {
  const b = map.getBounds();
  return { minLat: b.getSouth(), minLng: b.getWest(), maxLat: b.getNorth(), maxLng: b.getEast() };
};

interface Props {
  gl: maplibregl.Map | null;
  active: boolean;
  onSize: (size: number) => void;
}

/** Couche de l'atlas : mailles colorées selon le nombre d'espèces sauvages confirmées. */
export const AtlasLayer = ({ gl, active, onSize }: Props) => {
  const map = useMap();
  const [view, setView] = useState(() => ({ bounds: readBounds(map), zoom: map.getZoom() }));
  useMapEvents({ moveend: () => setView({ bounds: readBounds(map), zoom: map.getZoom() }) });

  const size = atlasSizeForZoom(view.zoom);
  const window_ = atlasQueryBounds(view.bounds, size);
  useEffect(() => { onSize(size); }, [size, onSize]);

  const { data } = useQuery({
    queryKey: ['atlas-cells', size, window_.minLat, window_.minLng, window_.maxLat, window_.maxLng],
    queryFn: () => fetchAtlasCells(window_, size),
    enabled: active,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (!gl) return;
    const apply = () => {
      ensureLayers(gl);
      LAYERS.forEach((id) => gl.setLayoutProperty(id, 'visibility', active ? 'visible' : 'none'));
      const geo = active && data ? cellsToGeoJSON(data, size) : null;
      (gl.getSource(SOURCE) as maplibregl.GeoJSONSource).setData((geo?.polygons ?? EMPTY) as never);
      (gl.getSource(LABEL_SOURCE) as maplibregl.GeoJSONSource).setData((geo?.labels ?? EMPTY) as never);
    };
    if (gl.isStyleLoaded()) apply();
    else {
      gl.once('load', apply);
      return () => { gl.off('load', apply); };
    }
  }, [gl, active, data, size]);

  return null;
};
