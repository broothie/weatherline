import type { ReactNode } from 'react';

export type HoverValuesProps = {
  values: string[];
  points?: boolean;
  marker?: (index: number) => ReactNode;
};

// Touch screens use the forecast column's accessibility label.
export function HoverValues(_props: HoverValuesProps) {
  return null;
}
