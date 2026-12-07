import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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

export function TemperatureGradient({
  low,
  high,
  units,
  horizontal = false,
}: {
  low: number;
  high: number;
  units: Units;
  horizontal?: boolean;
}) {
  const id = 'temp' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const toCelsius = (value: number) =>
    units === 'fahrenheit' ? ((value - 32) * 5) / 9 : value;
  const min = toCelsius(low),
    max = toCelsius(high);
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient
          id={id}
          x1="0%"
          y1="100%"
          x2={horizontal ? '100%' : '0%'}
          y2={horizontal ? '100%' : '0%'}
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
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
