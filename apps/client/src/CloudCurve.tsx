import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

export function CloudCurve({
  samples,
  before,
  after,
}: {
  samples: (number | null)[];
  before: number | null;
  after: number | null;
}) {
  const id = 'cloud' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const width = 100 / samples.length;
  const y = (cover: number) => 44 * (1 - cover / 100);
  let outline = '',
    fill = '',
    run = '',
    start = 0;
  samples.forEach((value, i) => {
    if (value === null) return;
    const previous = (i === 0 ? before : samples[i - 1]) ?? value;
    const next = (i === samples.length - 1 ? after : samples[i + 1]) ?? value;
    const left = i * width;
    if (!run) {
      start = left;
      run = `M${left},${y((previous + value) / 2)}`;
    }
    run += ` Q${left + width * 0.25},${y(value)} ${left + width * 0.5},${y(value)} Q${left + width * 0.75},${y(value)} ${left + width},${y((value + next) / 2)}`;
    if (samples[i + 1] == null) {
      outline += run;
      fill += `${run} L${left + width},44 L${start},44 Z`;
      run = '';
    }
  });
  return (
    <Svg
      width="100%"
      height={44}
      viewBox="0 0 100 44"
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1={0}
          x2={0}
          y1={44}
          y2={0}
        >
          <Stop offset={0} stopColor="#87ceeb" />
          <Stop offset={1} stopColor="#3f3f3f" />
        </LinearGradient>
      </Defs>
      <Path d={fill} fill={`url(#${id})`} fillOpacity={0.6} />
      <Path
        d={outline}
        stroke="#b2cbd6"
        fill="none"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </Svg>
  );
}
