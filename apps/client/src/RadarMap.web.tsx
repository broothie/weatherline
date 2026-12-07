import React, { useEffect, useRef } from 'react';
import maplibregl, { Map as GLMap, RasterTileSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BASEMAP, RADAR_CREDIT, radarTiles } from './data';
import type { RadarMapProps } from './RadarMap.types';

export default function RadarMap(props: RadarMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<GLMap | null>(null);
  const current = useRef(props);
  current.current = props;
  const ready = useRef(false);
  useEffect(() => {
    if (!container.current) return;
    let instance: GLMap;
    try {
      const p = current.current.place;
      instance = new maplibregl.Map({
        container: container.current,
        style: BASEMAP,
        center: [p.longitude, p.latitude],
        zoom: 6,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        maxPitch: 0,
        renderWorldCopies: false,
      });
      map.current = instance;
    } catch {
      current.current.onIssue(
        'This browser could not start the map. The forecast still works below.',
      );
      return;
    }
    instance.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right',
    );
    const onLoad = () => {
      // MapLibre initially opens compact attribution once its sources load.
      const credits = instance
        .getContainer()
        .querySelector<HTMLDetailsElement>('details.maplibregl-ctrl-attrib');
      if (credits?.open) {
        credits.open = false;
        credits.classList.remove('maplibregl-compact-show');
      }
      ready.current = true;
      syncRadar(instance, current.current);
    };
    const onError = (event: unknown) => {
      const e = event as { sourceId?: string; source?: { id?: string } };
      if (!ready.current) {
        current.current.onIssue(
          'Basemap could not load. Check your connection and reload.',
        );
        return;
      }
      if (e.sourceId === 'radar' || e.source?.id === 'radar')
        current.current.onIssue('Some radar tiles did not load.');
    };
    instance.on('load', onLoad);
    instance.on('error', onError);
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      instance.remove();
      ready.current = false;
      map.current = null;
    };
  }, []);
  useEffect(() => {
    map.current?.jumpTo({
      center: [props.place.longitude, props.place.latitude],
      zoom: 6,
    });
  }, [props.place.latitude, props.place.longitude]);
  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;
    syncRadar(m, props);
  }, [props.frame, props.enabled]);
  useEffect(() => {
    const m = map.current;
    if (ready.current && m?.getLayer('radar-overlay'))
      m.setPaintProperty('radar-overlay', 'raster-opacity', props.opacity);
  }, [props.opacity]);
  return (
    <div
      ref={container}
      aria-label="Interactive precipitation radar map"
      style={{ width: '100%', height: '100%', background: '#dce6e8' }}
    />
  );
}

function syncRadar(
  map: GLMap,
  { frame, enabled, opacity, onIssue }: RadarMapProps,
) {
  const source = map.getSource('radar') as RasterTileSource | undefined;
  if (!enabled || !frame) {
    if (map.getLayer('radar-overlay'))
      map.setLayoutProperty('radar-overlay', 'visibility', 'none');
    onIssue(null);
    return;
  }
  onIssue(null);
  const url = radarTiles(frame);
  if (!source) {
    map.addSource('radar', {
      type: 'raster',
      tiles: [url],
      tileSize: 256,
      maxzoom: 9,
      attribution: RADAR_CREDIT,
    });
    map.addLayer({
      id: 'radar-overlay',
      type: 'raster',
      source: 'radar',
      paint: { 'raster-opacity': opacity, 'raster-fade-duration': 0 },
    });
  } else {
    if (source.tiles[0] !== url) source.setTiles([url]);
    map.setLayoutProperty('radar-overlay', 'visibility', 'visible');
  }
}
