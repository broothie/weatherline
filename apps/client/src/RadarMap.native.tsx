import React from 'react';
import {
  MapView,
  Camera,
  RasterSource,
  RasterLayer,
} from '@maplibre/maplibre-react-native';
import { BASEMAP, RADAR_CREDIT, radarTiles } from './data';
import type { RadarMapProps } from './RadarMap.types';

export default function RadarMap({
  place,
  frame,
  enabled,
  opacity,
  onIssue,
}: RadarMapProps) {
  return (
    <MapView
      style={{ flex: 1 }}
      mapStyle={BASEMAP}
      attributionEnabled
      logoEnabled={false}
      onDidFinishLoadingMap={() => onIssue(null)}
      onDidFailLoadingMap={() =>
        onIssue('Basemap could not load. The forecast still works below.')
      }
    >
      <Camera
        key={place.latitude + ':' + place.longitude}
        defaultSettings={{
          centerCoordinate: [place.longitude, place.latitude],
          zoomLevel: 6,
        }}
      />
      {enabled && frame && (
        <RasterSource
          key={radarTiles(frame)}
          id="radar"
          tileUrlTemplates={[radarTiles(frame)]}
          tileSize={256}
          maxZoomLevel={9}
          attribution={RADAR_CREDIT}
        >
          <RasterLayer
            id="radar-overlay"
            style={{ rasterOpacity: opacity, rasterFadeDuration: 0 }}
          />
        </RasterSource>
      )}
    </MapView>
  );
}
