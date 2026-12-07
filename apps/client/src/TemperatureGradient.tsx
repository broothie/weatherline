import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop, Path } from 'react-native-svg';
import type { Units } from './data';

const stops = [
  [-30, '#e4f9ff'],
  [-15, '#84d9ff'],
  [0, '#468bff'],
  [10, '#38c5b4'],
  [20, '#e4dc64'],
  [30, '#ff9847'],
  [38, '#f34d66'],
  [45, '#bb63ee'],
] as const;

function colorAt(celsius: number) {
  if (celsius <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [end, to] = stops[i];
    if (celsius > end) continue;
    const [start, from] = stops[i - 1];
    const fraction = (celsius - start) / (end - start);
    const channels = [1, 3, 5].map((offset) => {
      const a = parseInt(from.slice(offset, offset + 2), 16);
      const b = parseInt(to.slice(offset, offset + 2), 16);
      return Math.round(a + fraction * (b - a));
    });
    return `rgb(${channels.join(',')})`;
  }
  return stops[stops.length - 1][1];
}

function TemperaturePaint({
  id,
  low,
  high,
  units,
  horizontal = false,
}: {
  id: string;
  low: number;
  high: number;
  units: Units;
  horizontal?: boolean;
}) {
  const toCelsius = (value: number) =>
    units === 'fahrenheit' ? ((value - 32) * 5) / 9 : value;
  const min = toCelsius(low),
    max = toCelsius(high);
  return (
    <Defs>
      <LinearGradient
        id={id}
        gradientUnits="userSpaceOnUse"
        x1={0}
        y1={horizontal ? 0 : 61}
        x2={horizontal ? 100 : 0}
        y2={horizontal ? 0 : 3}
      >
        {[
          { offset: 0, color: colorAt(min) },
          ...stops
            .filter(([t]) => t > min && t < max)
            .map(([t, color]) => ({
              offset: (t - min) / (max - min),
              color,
            })),
          { offset: 1, color: colorAt(max) },
        ].map(({ offset, color }) => (
          <Stop key={offset} offset={offset} stopColor={color} />
        ))}
      </LinearGradient>
    </Defs>
  );
}

export function TemperatureGradient() {
  const id = 'scale' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
    >
      <TemperaturePaint
        id={id}
        low={-30}
        high={45}
        units="celsius"
        horizontal
      />
      <Rect width={100} height={8} fill={`url(#${id})`} />
    </Svg>
  );
}

export function temperatureY(value: number, min: number, max: number) {
  return max === min
    ? 32
    : 61 - 58 * Math.max(0, Math.min(1, (value - min) / (max - min)));
}

export type TemperatureRange = { low: number; high: number };

// Evaluate the same quadratic used by each half of the band.
export function bandRangeAt(
  ranges: TemperatureRange[],
  index: number,
  fraction: number,
): TemperatureRange {
  const current = ranges[index];
  const adjacent = ranges[index + (fraction < 0.5 ? -1 : 1)] ?? current;
  const weight = (2 * fraction - 1) ** 2 / 2;
  return {
    low: current.low + weight * (adjacent.low - current.low),
    high: current.high + weight * (adjacent.high - current.high),
  };
}

export function TemperatureBand({
  ranges,
  index,
  min,
  max,
  units,
}: {
  ranges: TemperatureRange[];
  index: number;
  min: number;
  max: number;
  units: Units;
}) {
  const id = 'trace' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  // Each column owns half of each adjoining curve. Shared midpoints and
  // matching tangents keep both edges smooth across column boundaries.
  function edge(key: keyof TemperatureRange, reverse: boolean) {
    const current = ranges[index][key];
    const previous = ranges[index - 1]?.[key] ?? current;
    const next = ranges[index + 1]?.[key] ?? current;
    const y = temperatureY(current, min, max);
    const left = temperatureY((previous + current) / 2, min, max);
    const right = temperatureY((current + next) / 2, min, max);
    return reverse
      ? `L100,${right} Q75,${y} 50,${y} Q25,${y} 0,${left}`
      : `M0,${left} Q25,${y} 50,${y} Q75,${y} 100,${right}`;
  }
  const band = `${edge('high', false)} ${edge('low', true)} Z`;
  return (
    <Svg
      width="100%"
      height={64}
      viewBox="0 0 100 64"
      preserveAspectRatio="none"
    >
      <TemperaturePaint id={id} low={min} high={max} units={units} />
      <Path d={band} fill={`url(#${id})`} fillOpacity={0.72} />
    </Svg>
  );
}
