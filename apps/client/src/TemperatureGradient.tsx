import React, { useId } from 'react';
import Svg, {
  Defs,
  LinearGradient,
  Rect,
  Stop,
  Path,
  Circle,
} from 'react-native-svg';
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

export function TemperatureTrace({
  samples,
  min,
  max,
  units,
}: {
  samples: (number | null)[];
  min: number;
  max: number;
  units: Units;
}) {
  const id = 'trace' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const points = samples.map((t, i) =>
    t === null
      ? null
      : {
          x: (100 * i) / (samples.length - 1),
          y: temperatureY(t, min, max),
        },
  );
  const path = points
    .map((point, i) =>
      point ? `${points[i - 1] ? 'L' : 'M'}${point.x},${point.y}` : '',
    )
    .join(' ');
  return (
    <Svg
      width="100%"
      height={64}
      viewBox="0 0 100 64"
      preserveAspectRatio="none"
    >
      <TemperaturePaint id={id} low={min} high={max} units={units} />
      <Path
        d={path}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={3}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {points.map((p, i) =>
        p && !points[i - 1] && !points[i + 1] ? (
          <Circle key={i} cx={p.x} cy={p.y} r={2} fill={`url(#${id})`} />
        ) : null,
      )}
    </Svg>
  );
}
