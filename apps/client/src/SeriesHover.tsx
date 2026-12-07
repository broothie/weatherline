export type SeriesHoverProps = {
  slots: number;
  active: number | null;
  label: string;
  top: number;
  height: number;
};

export function SeriesHover(_props: SeriesHoverProps) {
  return null;
}

export type HoverSurfaceProps = Pick<
  SeriesHoverProps,
  'slots' | 'active' | 'top'
> & {
  onSelect: (index: number | null) => void;
};
export function HoverSurface(_props: HoverSurfaceProps) {
  return null;
}
