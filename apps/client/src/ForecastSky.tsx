import React, { useId } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Pattern,
  Rect,
  Stop,
} from 'react-native-svg';
import { wetCodes, precipColors, type PrecipSample } from './precipitation';

const precipitationFall = {
  from: { transform: [{ translateY: 0 }] },
  to: { transform: [{ translateY: 48 }] },
};
export function ForecastSky({
  code,
  cover,
  index,
  panel,
  precipitation,
  probability,
  periodHours,
  totalMm,
  last,
}: {
  code: number;
  cover: number | null;
  index: number;
  panel: string;
  precipitation: (PrecipSample | null)[];
  probability: number | null;
  periodHours: number;
  totalMm: number | null | undefined;
  last: boolean;
}) {
  const id = 'sky' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reducedMotion = useReducedMotion();
  const amounts = new Map<keyof typeof precipColors, number>();
  for (const sample of precipitation) {
    for (const layer of sample?.layers ?? []) {
      amounts.set(layer.type, (amounts.get(layer.type) ?? 0) + layer.amount);
    }
  }
  const dominant = [...amounts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const kind =
    totalMm === 0
      ? undefined
      : (dominant ??
        wetCodes[code] ??
        (totalMm && totalMm > 0 ? 'Type unknown' : undefined));
  const fraction = (cover ?? (kind || code >= 3 ? 100 : code * 35)) / 100;
  const channel = (clear: number, cloudy: number) =>
    Math.round(clear + (cloudy - clear) * fraction);
  const sky = `rgb(${channel(34, 85)},${channel(109, 92)},${channel(151, 101)})`;
  const soft = kind === 'Snow' || kind === 'Hail';
  const color = kind ? precipColors[kind] : '#e1eff3';
  const size = 0.55 + Math.min(100, Math.max(0, probability ?? 50)) / 100;
  const rate = totalMm == null ? null : Math.max(0, totalMm) / periodHours;
  const speed = rate == null ? 1 : 0.6 + (2 * rate) / (1 + rate);
  const durationMs = Math.round((kind === 'Snow' ? 4000 : 1600) / speed);
  const streak = (kind === 'Drizzle' ? 3 : 9) * size;
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        { overflow: 'hidden', backgroundColor: sky },
        index === 0 && { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 },
        last && { borderTopRightRadius: 12, borderBottomRightRadius: 12 },
      ]}
    >
      {kind && (
        <Animated.View
          style={[
            { position: 'absolute', left: 0, right: 0, top: -48, bottom: 0 },
            !reducedMotion && {
              animationName: precipitationFall,
              animationDuration: durationMs,
              animationIterationCount: 'infinite',
              animationTimingFunction: 'linear',
            },
          ]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <Pattern
                id={id}
                x={(index * 31) % 96}
                y={(index * 13) % 48}
                width={96}
                height={48}
                patternUnits="userSpaceOnUse"
              >
                {soft ? (
                  <>
                    <Circle
                      cx={20}
                      cy={12}
                      r={(kind === 'Snow' ? 2 : 2.6) * size}
                      fill={color}
                      opacity={0.65}
                    />
                    <Circle
                      cx={71}
                      cy={35}
                      r={1.5 * size}
                      fill={color}
                      opacity={0.5}
                    />
                  </>
                ) : (
                  <Path
                    d={`M18 7l${-streak / 3} ${streak} M57 25l${-streak / 3} ${streak} M85 4l${-streak / 4} ${streak * 0.75}`}
                    stroke={color}
                    strokeWidth={1.6 * size}
                    strokeLinecap="round"
                    opacity={0.7}
                  />
                )}
              </Pattern>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </Animated.View>
      )}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id + 'fade'} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={panel} stopOpacity={0.22} />
            <Stop offset="0.4" stopColor={panel} stopOpacity={0.72} />
            <Stop offset="0.85" stopColor={panel} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}fade)`} />
      </Svg>
    </View>
  );
}
