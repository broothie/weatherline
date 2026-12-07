import type { Place, RadarFrame } from './data';
export type RadarMapProps = {
  place: Place;
  frame: RadarFrame | null;
  opacity: number;
  enabled: boolean;
  onIssue: (message: string | null) => void;
};
