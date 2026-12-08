import { HoverSurface, SeriesHover } from '../src/SeriesHover';
import { HoverValues } from '../src/HoverValues';
import {
  precipColors,
  precipitationSeries,
  type PrecipSample,
} from '../src/precipitation';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Info,
  X,
  Locate,
  CircleDot,
  Play,
  Pause,
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  Snowflake,
  CloudLightning,
  CloudHail,
  CloudRain,
  CircleHelp,
  type LucideIcon,
} from 'lucide-react-native';
import Head from 'expo-router/head';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, XStack, YStack } from 'tamagui';
import {
  TemperatureGradient,
  TemperatureBand,
  bandRangeAt,
  type TemperatureRange,
  temperatureY,
} from '../src/TemperatureGradient';
import { CloudCurve } from '../src/CloudCurve';
import { ForecastSky } from '../src/ForecastSky';
import RadarMap from '../src/RadarMap';
import {
  DEFAULT_PLACE,
  Place,
  Forecast,
  Units,
  condition,
  frameTime,
  getForecast,
  getRegion,
  hasRadar,
  hourlyStart,
  currentPlace,
  getForecastRun,
  radarTimeline,
  searchPlaces,
  InvalidCoordinates,
  type RadarFrame,
} from '../src/data';
import { deviceCoordinates, LocationDenied } from '../src/location';

// Open-Meteo's forecast timestamps are already local to the forecast location.
const localClock = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
});
function compactHour(time: string) {
  const digits = time.slice(11, 13);
  if (!localClock.resolvedOptions().hour12) return digits;
  const hour = Number(digits);
  return `${hour % 12 || 12}${hour < 12 ? 'A' : 'P'}`;
}
const shortDay = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  timeZone: 'UTC',
});
const shortDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function regionalUnits(country?: string): Units {
  // Unicode CLDR temperature preferences for weather.
  return ['BS', 'BZ', 'KY', 'PR', 'PW', 'US'].includes(country ?? '')
    ? 'fahrenheit'
    : 'celsius';
}

function savedUnits(): Units | null {
  try {
    const value = globalThis.localStorage?.getItem('weatherline.units');
    return value === 'fahrenheit' || value === 'celsius' ? value : null;
  } catch {
    return null;
  }
}

const palette = {
  bg: '#08141c',
  panel: '#0f202a',
  line: '#263843',
  fg: '#eef7f6',
  muted: '#abc1ca',
  accent: '#a9ebcf',
  dark: '#0b2821',
  alert: '#ffd5a7',
};
const degree = (v: number | null | undefined) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(v) + '°' : '—';
const pop = (v: number | null | undefined) =>
  typeof v === 'number' ? v + '%' : '—';
function Txt({
  children,
  tone = palette.fg,
  size = 15,
  strong = false,
  selectable = false,
  textAlign,
}: {
  children: React.ReactNode;
  tone?: string;
  size?: number;
  strong?: boolean;
  selectable?: boolean;
  textAlign?: 'left';
}) {
  return (
    <Text
      textAlign={textAlign}
      selectable={selectable}
      color={tone}
      fontSize={size}
      lineHeight={size + 6}
      fontWeight={strong ? '700' : '400'}
    >
      {children}
    </Text>
  );
}
function Action({
  label,
  icon: Icon,
  onPress,
  selected = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        selected && s.active,
        pressed && { opacity: 0.78 },
        disabled && { opacity: 0.42 },
      ]}
    >
      {Icon ? (
        <Icon size={18} color={palette.fg} />
      ) : (
        <Txt tone={selected ? palette.dark : palette.fg} strong size={14}>
          {label}
        </Txt>
      )}
      {Icon && <HoverValues values={[accessibilityLabel || label]} />}
    </Pressable>
  );
}
function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <Text
      selectable={false}
      fontSize={13}
      letterSpacing={1.7}
      fontWeight="700"
      color={palette.accent}
    >
      {children}
    </Text>
  );
}
function Surface({ children }: { children: React.ReactNode }) {
  return (
    <YStack
      gap={12}
      padding={16}
      backgroundColor={palette.panel}
      borderColor={palette.line}
      borderWidth={1}
      borderRadius={17}
    >
      {children}
    </YStack>
  );
}
const weatherIcons: Record<ReturnType<typeof condition>, LucideIcon> = {
  Clear: Sun,
  'Partly cloudy': CloudSun,
  Overcast: Cloud,
  Fog: CloudFog,
  Snow: Snowflake,
  Thunderstorms: CloudLightning,
  'Freezing rain': CloudHail,
  Rain: CloudRain,
  Unknown: CircleHelp,
};

function CurrentConditions({
  data,
  busy,
  error,
  units,
  refresh,
}: {
  data: Forecast | null;
  busy: boolean;
  error: string | null;
  units: Units;
  refresh: () => void;
}) {
  if (!data)
    return (
      <Surface>
        {busy ? (
          <XStack gap={10} alignItems="center">
            <ActivityIndicator color={palette.accent} />
            <Txt>Loading forecast…</Txt>
          </XStack>
        ) : (
          <>
            <Txt tone={palette.alert}>{error ?? 'Forecast unavailable.'}</Txt>
            <Action label="Retry forecast" onPress={refresh} />
          </>
        )}
      </Surface>
    );
  const current = data.current;
  const label = condition(current.weather_code);
  const Icon = weatherIcons[label];
  return (
    <Surface>
      <XStack
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={8}
      >
        <XStack alignItems="center" gap={10}>
          <Txt size={28} strong>
            {degree(current.temperature_2m)}
          </Txt>
          <View>
            <Icon size={22} color={palette.accent} />
            <HoverValues
              values={[
                `${label} · ${degree(current.temperature_2m)}${units === 'fahrenheit' ? 'F' : 'C'}`,
              ]}
            />
          </View>
          <Txt strong>{label}</Txt>
        </XStack>
        <Txt size={14} tone={palette.muted}>
          Feels like {degree(current.apparent_temperature)} · Humidity{' '}
          {pop(current.relative_humidity_2m)} · Wind{' '}
          {Math.round(current.wind_speed_10m)}{' '}
          {units === 'fahrenheit' ? 'mph' : 'km/h'}
        </Txt>
      </XStack>
    </Surface>
  );
}

function skyShade(cover: number | null) {
  if (cover === null) return 'transparent';
  const overcast = 63;
  const channel = (clear: number) =>
    Math.round(clear + (overcast - clear) * (cover / 100));
  return `rgb(${channel(135)}, ${channel(206)}, ${channel(235)})`;
}

function ForecastLegend({
  units,
  open,
  close,
}: {
  units: Units;
  open: boolean;
  close: () => void;
}) {
  return (
    <Modal
      accessibilityLabel="Forecast legend"
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={s.modalBackdrop}>
        <Pressable
          accessible={false}
          tabIndex={-1}
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View style={s.legendDialog} accessibilityViewIsModal>
          <XStack justifyContent="flex-end">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close legend"
              onPress={close}
              style={s.infoButton}
            >
              <X size={20} color={palette.fg} />
              <HoverValues values={['Close legend']} />
            </Pressable>
          </XStack>
          <ScrollView style={{ flexGrow: 0 }}>
            <YStack gap={5}>
              <Txt size={12} tone={palette.muted}>
                Temperature · °{units === 'fahrenheit' ? 'F' : 'C'}
              </Txt>
              <View style={{ height: 8, borderRadius: 4, overflow: 'hidden' }}>
                <TemperatureGradient />
                <HoverValues
                  points
                  values={Array.from(
                    { length: 76 },
                    (_, i) =>
                      degree(
                        units === 'fahrenheit'
                          ? ((i - 30) * 9) / 5 + 32
                          : i - 30,
                      ) + (units === 'fahrenheit' ? 'F' : 'C'),
                  )}
                />
              </View>
              <XStack justifyContent="space-between">
                {[-30, -5, 20, 45].map((t) => (
                  <Txt key={t} size={12} tone={palette.muted}>
                    {degree(units === 'fahrenheit' ? (t * 9) / 5 + 32 : t)}
                  </Txt>
                ))}
              </XStack>
              <Txt size={12} tone={palette.muted}>
                Precipitation · Each segment spans 15 minutes in the hourly
                forecast or one hour from midnight in the daily forecast. Taller
                bars mean more precipitation. Stacked colors show its mix in
                liquid-equivalent{' '}
                {units === 'fahrenheit' ? 'inches' : 'millimeters'}.
              </Txt>
              <XStack flexWrap="wrap" gap={10}>
                {Object.entries(precipColors).map(([name, color]) => (
                  <XStack key={name} alignItems="center" gap={4}>
                    <View
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 2,
                        backgroundColor: color,
                      }}
                    >
                      <HoverValues values={[name]} />
                    </View>
                    <Txt size={12} tone={palette.muted}>
                      {name}
                    </Txt>
                  </XStack>
                ))}
              </XStack>
              <XStack gap={5} alignItems="center">
                <Txt size={12} tone={palette.muted}>
                  Sky · Hourly · Clear
                </Txt>
                {[0, 25, 50, 75, 100].map((cover) => (
                  <View
                    key={cover}
                    style={{
                      width: 9,
                      height: 7,
                      backgroundColor: skyShade(cover),
                    }}
                  >
                    <HoverValues values={[`${cover}% cloud cover`]} />
                  </View>
                ))}
                <Txt size={12} tone={palette.muted}>
                  Overcast
                </Txt>
              </XStack>
            </YStack>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function ForecastHeading({
  title,
  onShowLegend,
}: {
  title: string;
  onShowLegend: () => void;
}) {
  return (
    <XStack alignItems="center" gap={4}>
      <Kicker>{title.toUpperCase()}</Kicker>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Show ${title.toLowerCase()} legend`}
        onPress={onShowLegend}
        style={s.infoButton}
      >
        <Info size={17} color={palette.muted} />
        <HoverValues values={[`Show ${title.toLowerCase()} legend`]} />
      </Pressable>
    </XStack>
  );
}

function precipitationSlots(
  series: Map<number, PrecipSample>,
  start: string,
  count: number,
  minutes: number,
) {
  const time = Date.parse(start + 'Z');
  return Array.from(
    { length: count },
    (_, i) => series.get(time + (i + 1) * minutes * 60000) ?? null,
  );
}

type Plot = 'temperature' | 'cloud' | 'precip';
type MeasurePlot = (plot: Plot, top: number) => void;

function formatPrecip(mm: number, units: Units) {
  return units === 'fahrenheit'
    ? Number((mm / 25.4).toFixed(3)) + ' in'
    : Number(mm.toFixed(3)) + ' mm';
}

function ForecastGrid({
  min,
  max,
  peak,
  units,
  children,
}: {
  min: number;
  max: number;
  peak: number;
  units: Units;
  children: (measure: MeasurePlot) => React.ReactNode;
}) {
  const [tops, setTops] = useState<Partial<Record<Plot, number>>>({});
  const measure: MeasurePlot = (plot, top) =>
    setTops((previous) =>
      previous[plot] === top ? previous : { ...previous, [plot]: top },
    );
  const temperatures = min === max ? [min] : [max, (max + min) / 2, min];
  const ticks = [
    ...temperatures.map((value) => ({
      top: tops.temperature,
      offset: temperatureY(value, min, max),
      label:
        Number(value.toFixed(1)) + '°' + (units === 'fahrenheit' ? 'F' : 'C'),
    })),
    ...[100, 50, 0].map((value) => ({
      top: tops.cloud,
      offset: (1 - value / 100) * 44,
      label: value + '%',
    })),
    ...[1, 0.5, 0].map((fraction) => ({
      top: tops.precip,
      offset: (1 - fraction) * 35,
      label: formatPrecip(peak * fraction, units),
    })),
  ];
  return (
    <View style={s.chartFrame}>
      <View pointerEvents="none" style={s.axisSidebar}>
        {ticks.map(({ top, offset, label }, i) =>
          top === undefined ? null : (
            <View key={i} style={[s.gridTick, { top: top + offset - 8 }]}>
              <Text selectable={false} style={s.axisValue}>
                {label}
              </Text>
            </View>
          ),
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.chartColumns}
      >
        <View style={s.chartBody}>
          {children(measure)}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {ticks.map(({ top, offset }, i) =>
              top === undefined ? null : (
                <View key={i} style={[s.gridRule, { top: top + offset }]} />
              ),
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function ForecastColumn({
  measure,
  temperatures,
  startTime,
  date,
  label,
  code,
  rain,
  precipitation,
  precipMax,
  fallbackPrecipTotal,
  cloudCover,
  cloudBefore,
  cloudAfter,
  units,
  ranges,
  rangeIndex,
  min,
  max,
}: {
  measure?: MeasurePlot;
  temperatures: (number | null)[];
  startTime: string;
  date?: string;
  label: string;
  code: number;
  rain: number | null;
  precipMax: number;
  fallbackPrecipTotal?: number | null;
  precipitation: (PrecipSample | null)[];
  cloudCover: (number | null)[];
  cloudBefore: number | null;
  cloudAfter: number | null;
  units: Units;
  ranges: TemperatureRange[];
  rangeIndex: number;
  min: number;
  max: number;
}) {
  const { low, high } = ranges[rangeIndex];
  const name = condition(code);
  const Icon = weatherIcons[name];
  const readings = cloudCover.filter(
    (value): value is number => value !== null,
  );
  const coverPercent = readings.length
    ? Math.round(
        readings.reduce((sum, value) => sum + value, 0) / readings.length,
      )
    : null;
  const coverLabel =
    cloudCover.length === 1 ? 'Cloud cover' : 'Average cloud cover';
  const minutes = precipitation.length === 4 ? 15 : 60;
  const unit = units === 'fahrenheit' ? 'F' : 'C';
  const clock = (offset: number) =>
    localClock.format(Date.parse(startTime + 'Z') + offset * 60000);
  const precipAmount = (mm: number) => formatPrecip(mm, units);
  const totalMm = precipitation.every((sample) => sample !== null)
    ? precipitation.reduce((sum, sample) => sum + sample.amount, 0)
    : fallbackPrecipTotal;
  const total = totalMm == null ? '—' : precipAmount(totalMm);
  const totalLabel =
    totalMm == null
      ? 'Total precipitation unavailable'
      : `Total precipitation: ${total}`;
  const interval = (i: number, duration: number) =>
    `${clock(i * duration)}–${clock((i + 1) * duration)}`;
  const [active, setActive] = useState<number | null>(null);
  const [plotTop, setPlotTop] = useState<number | null>(null);
  const inspecting = active !== null;
  useEffect(() => {
    if (!inspecting || typeof window === 'undefined') return;
    const hide = () => setActive(null);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('blur', hide);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('blur', hide);
      window.removeEventListener('keydown', key);
    };
  }, [inspecting]);
  const slots = precipitation.length;
  const point = active ?? 0;
  const bucket = point;
  const hover = { slots, active };
  const range = bandRangeAt(ranges, rangeIndex, (point + 0.5) / slots);
  const rangeTop = temperatureY(range.high, min, max);
  const cloudSlot = cloudCover.length === 1 ? 0 : bucket;
  const cloud = cloudCover[cloudSlot];
  const sample = precipitation[bucket];
  const temp = temperatures[point];
  const amounts = precipitation.map((sample) =>
    sample
      ? sample.layers
          .map((layer) => `${precipAmount(layer.amount)} ${layer.type}`)
          .join(' + ') || '0 Dry'
      : 'unavailable',
  );
  const precipitationLabel = `Precipitation per ${minutes} minutes: ${amounts.join(', ')}`;
  return (
    <View
      accessible
      accessibilityLabel={`${[label, date].filter(Boolean).join(', ')}, ${name}, ${pop(rain)} chance of precipitation. ${totalLabel}, low ${degree(low)}, high ${degree(high)}. ${coverLabel} ${coverPercent === null ? 'unavailable' : pop(coverPercent)}. ${precipitationLabel}. Hourly cloud cover: ${cloudCover.map((value) => (value === null ? 'unavailable' : value + '%')).join(', ')}`}
      style={s.rangeColumn}
    >
      <ForecastSky
        probability={rain}
        periodHours={(precipitation.length * minutes) / 60}
        totalMm={totalMm}
        code={code}
        cover={coverPercent}
        index={rangeIndex}
        precipitation={precipitation}
      />
      <View style={s.forecastPeriod}>
        <Txt size={14} strong>
          {label}
        </Txt>
        {date && (
          <Txt size={12} tone={palette.fg}>
            {date}
          </Txt>
        )}
        <Icon size={18} color={palette.accent} />
        <HoverValues
          values={[
            `${label} · ${name} · Low ${degree(low)}${unit}, high ${degree(high)}${unit}`,
          ]}
        />
      </View>
      <View
        style={{ width: '100%' }}
        onLayout={(e) => {
          const top = e.nativeEvent.layout.y;
          setPlotTop(top);
          measure?.('temperature', top);
        }}
      >
        <TemperatureBand
          ranges={ranges}
          index={rangeIndex}
          min={min}
          max={max}
          units={units}
        />
        <SeriesHover
          {...hover}
          top={rangeTop}
          height={Math.max(2, temperatureY(range.low, min, max) - rangeTop)}
          label={`${[date, clock(point * minutes)].filter(Boolean).join(' · ')} · ${temp == null ? 'Temperature unavailable' : temp + '°' + unit}\n${date ? 'Day' : 'Hour'} high ${degree(high)}${unit} · low ${degree(low)}${unit}`}
        />
      </View>
      <View
        style={[s.cloudPlot, s.forecastRowSpacing]}
        onLayout={measure && ((e) => measure('cloud', e.nativeEvent.layout.y))}
      >
        <CloudCurve
          samples={cloudCover}
          before={cloudBefore}
          after={cloudAfter}
        />
        <SeriesHover
          {...hover}
          top={0}
          height={44}
          label={`Cloud cover · ${cloud == null ? 'unavailable' : pop(cloud)}`}
        />
      </View>
      <XStack
        width="100%"
        onLayout={measure && ((e) => measure('precip', e.nativeEvent.layout.y))}
        height={36}
        style={s.forecastRowSpacing}
        alignItems="flex-end"
        borderBottomWidth={1}
        borderColor={palette.line}
      >
        {precipitation.map((sample, i) => (
          <View
            key={i}
            style={{ flex: 1, paddingHorizontal: minutes === 15 ? 1 : 0.25 }}
          >
            <YStack
              height={sample ? (35 * sample.amount) / precipMax : 2}
              backgroundColor={
                sample ? 'transparent' : precipColors.Unavailable
              }
              borderTopLeftRadius={3}
              borderTopRightRadius={3}
              overflow="hidden"
              flexDirection="column-reverse"
            >
              {sample?.layers.map((layer) => (
                <View
                  key={layer.type}
                  style={{
                    flex: layer.amount / sample.amount,
                    backgroundColor: precipColors[layer.type],
                  }}
                />
              ))}
            </YStack>
          </View>
        ))}
        <SeriesHover
          {...hover}
          top={0}
          height={35}
          label={[
            `${interval(bucket, minutes)} · ${sample ? precipAmount(sample.amount) : 'Precipitation unavailable'}`,
            ...(sample?.layers.map(
              (layer) => `${layer.type}: ${precipAmount(layer.amount)}`,
            ) ?? []),
          ].join('\n')}
        />
      </XStack>
      {plotTop !== null && (
        <HoverSurface {...hover} top={plotTop} onSelect={setActive} />
      )}
    </View>
  );
}

function ForecastCharts({ data, units }: { data: Forecast; units: Units }) {
  const [legendOpen, setLegendOpen] = useState(false);
  const showLegend = () => setLegendOpen(true);
  const { hourly, daily, minutely_15: quarterHours } = data;
  const start = hourlyStart(data);
  const temperatures = new Map(
    hourly.time.map((time, i) => [
      Date.parse(time + 'Z'),
      hourly.temperature_2m[i],
    ]),
  );
  const quarterTemperatures = new Map(temperatures);
  quarterHours?.time.forEach((time, i) => {
    const value = quarterHours.temperature_2m[i];
    if (value != null) quarterTemperatures.set(Date.parse(time + 'Z'), value);
  });
  function sampleWindow(
    series: Map<number, number>,
    start: string,
    intervals: number,
    minutes: number,
  ) {
    const stamp = Date.parse(start + 'Z');
    return Array.from(
      { length: intervals + 1 },
      (_, i) => series.get(stamp + i * minutes * 60000) ?? null,
    );
  }
  const quarterRain = precipitationSeries(quarterHours);
  const hourlyRain = precipitationSeries(hourly);
  const skyByTime = new Map(
    hourly.time.map((time, i) => [time, hourly.cloud_cover?.[i] ?? null]),
  );
  const hours = hourly.time.slice(start, start + 12);
  const quarterBars = hours.map((time) =>
    precipitationSlots(quarterRain, time, 4, 15),
  );
  const dailyBars = daily.time.map((day) =>
    precipitationSlots(hourlyRain, day + 'T00:00', 24, 60),
  );
  const peak = (bars: (PrecipSample | null)[][]) =>
    Math.max(0.1, ...bars.flat().map((sample) => sample?.amount ?? 0));
  const quarterPeak = peak(quarterBars),
    dailyPeak = peak(dailyBars);
  const visibleDays = daily.time
    .map((day, i) => (hours.some((time) => time.startsWith(day)) ? i : -1))
    .filter((i) => i >= 0);
  const hourlySamples = hours.map((time) =>
    sampleWindow(quarterTemperatures, time, 4, 15),
  );
  const hourlyRanges = hourlySamples.map((samples) => {
    const readings = samples.filter((t): t is number => t !== null);
    return { low: Math.min(...readings), high: Math.max(...readings) };
  });
  const dailyRanges = daily.time.map((_, i) => ({
    low: daily.temperature_2m_min[i],
    high: daily.temperature_2m_max[i],
  }));
  const hourlyMin = Math.min(
    ...visibleDays.map((i) => daily.temperature_2m_min[i]),
    ...hourlyRanges.map((range) => range.low),
  );
  const hourlyMax = Math.max(
    ...visibleDays.map((i) => daily.temperature_2m_max[i]),
    ...hourlyRanges.map((range) => range.high),
  );
  const weeklyLow = Math.min(...daily.temperature_2m_min);
  const weeklyHigh = Math.max(...daily.temperature_2m_max);
  return (
    <>
      <Surface>
        <ForecastHeading title="Next 12 hours" onShowLegend={showLegend} />
        <ForecastGrid
          min={hourlyMin}
          max={hourlyMax}
          peak={quarterPeak}
          units={units}
        >
          {(measure) =>
            hours.map((time, j) => {
              const i = start + j;
              return (
                <ForecastColumn
                  temperatures={hourlySamples[j]}
                  measure={j === 0 ? measure : undefined}
                  startTime={time}
                  units={units}
                  key={time + i}
                  label={j === 0 ? 'Now' : compactHour(time)}
                  code={hourly.weather_code[i]}
                  precipitation={quarterBars[j]}
                  fallbackPrecipTotal={
                    hourlyRain.get(Date.parse(time + 'Z') + 3600000)?.amount
                  }
                  precipMax={quarterPeak}
                  cloudCover={[hourly.cloud_cover?.[i] ?? null]}
                  cloudBefore={
                    j > 0 ? (hourly.cloud_cover?.[i - 1] ?? null) : null
                  }
                  cloudAfter={
                    j + 1 < hours.length
                      ? (hourly.cloud_cover?.[i + 1] ?? null)
                      : null
                  }
                  rain={hourly.precipitation_probability[i]}
                  ranges={hourlyRanges}
                  rangeIndex={j}
                  min={hourlyMin}
                  max={hourlyMax}
                />
              );
            })
          }
        </ForecastGrid>
      </Surface>
      <Surface>
        <ForecastHeading title="7-day forecast" onShowLegend={showLegend} />
        <ForecastGrid
          min={weeklyLow}
          max={weeklyHigh}
          peak={dailyPeak}
          units={units}
        >
          {(measure) =>
            daily.time.map((day, i) => (
              <ForecastColumn
                temperatures={sampleWindow(
                  temperatures,
                  day + 'T00:00',
                  24,
                  60,
                )}
                measure={i === 0 ? measure : undefined}
                startTime={day + 'T00:00'}
                units={units}
                key={day}
                label={i === 0 ? 'Today' : shortDay.format(Date.parse(day))}
                date={shortDate.format(Date.parse(day))}
                code={daily.weather_code[i]}
                precipitation={dailyBars[i]}
                fallbackPrecipTotal={daily.precipitation_sum?.[i]}
                precipMax={dailyPeak}
                cloudBefore={
                  skyByTime.get(daily.time[i - 1] + 'T23:00') ?? null
                }
                cloudAfter={skyByTime.get(daily.time[i + 1] + 'T00:00') ?? null}
                cloudCover={Array.from(
                  { length: 24 },
                  (_, hour) =>
                    skyByTime.get(
                      `${day}T${String(hour).padStart(2, '0')}:00`,
                    ) ?? null,
                )}
                rain={daily.precipitation_probability_max[i]}
                ranges={dailyRanges}
                rangeIndex={i}
                min={weeklyLow}
                max={weeklyHigh}
              />
            ))
          }
        </ForecastGrid>
      </Surface>
      <ForecastLegend
        units={units}
        open={legendOpen}
        close={() => setLegendOpen(false)}
      />
    </>
  );
}

function RadarTimeline({
  slots,
  selected,
  tz,
  onSelect,
}: {
  slots: RadarFrame[];
  selected: number;
  tz: string;
  onSelect: (slot: RadarFrame) => void;
}) {
  const [width, setWidth] = useState(0);
  const clock = React.useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: tz,
      }),
    [tz],
  );
  const stride = Math.max(
    1,
    Math.ceil((slots.length * 62) / Math.max(1, width)),
  );
  return (
    <View
      style={[s.section, s.timeline]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {slots.map((slot, i) => {
        const time = slot.stamp,
          isNow = i === 0;
        const active = time === selected;
        const color = isNow ? palette.fg : '#efc58e';
        const showLabel = i % stride === 0;
        const label = isNow ? 'Now' : clock.format(time);
        return (
          <Pressable
            key={time}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={
              (isNow ? 'Now, ' : '') +
              'forecast radar frame ' +
              frameTime(time, tz)
            }
            onPress={() => onSelect(slot)}
            style={s.tick}
          >
            <View
              style={[
                s.tickBar,
                { backgroundColor: color, opacity: active ? 1 : 0.42 },
              ]}
            />
            <HoverValues values={[`Radar forecast · ${frameTime(time, tz)}`]} />
            {showLabel && (
              <Text
                selectable={false}
                pointerEvents="none"
                style={[s.tickLabel, i === slots.length - 1 && s.lastTickLabel]}
                color={active || isNow ? color : palette.muted}
              >
                {label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Home() {
  const wide = useWindowDimensions().width >= 940;
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE),
    [chosenUnits, setChosenUnits] = useState<Units | null>(savedUnits);
  const [detectedUnits, setDetectedUnits] = useState(() => {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    const region = locale
      .split('-')
      .slice(1)
      .find((part) => /^[A-Z]{2}$/.test(part));
    return regionalUnits(region);
  });
  const units = chosenUnits ?? detectedUnits;
  useEffect(() => {
    const ac = new AbortController();
    getRegion(ac.signal)
      .then(({ country, place: estimate }) => {
        if (ac.signal.aborted) return;
        if (country) setDetectedUnits(regionalUnits(country));
        if (estimate)
          setPlace((current) =>
            current === DEFAULT_PLACE ? estimate : current,
          );
      })
      .catch(() => {});
    return () => ac.abort();
  }, []);
  function setUnits(value: Units) {
    setChosenUnits(value);
    try {
      globalThis.localStorage?.setItem('weatherline.units', value);
    } catch {
      /* Storage can be disabled. */
    }
  }
  const [query, setQuery] = useState(''),
    [results, setResults] = useState<Place[]>([]),
    [searchStatus, setSearchStatus] = useState(''),
    [searching, setSearching] = useState(false);
  const [fieldWidth, setFieldWidth] = useState(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const searchAbort = useRef<AbortController | null>(null);
  const selectFirst = useRef(false);
  const [dropdownTop, setDropdownTop] = useState(0);
  const dropdownOpen = results.length > 0 || searchStatus !== '';
  function dismissResults() {
    clearTimeout(searchTimer.current);
    searchAbort.current?.abort();
    selectFirst.current = false;
    setSearching(false);
    setResults([]);
    setSearchStatus('');
  }
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissResults();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const locationRequest = useRef(0);
  const [locating, setLocating] = useState(false),
    [locationStatus, setLocationStatus] = useState('');
  const [forecast, setForecast] = useState<Forecast | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState<string | null>(null),
    [retry, setRetry] = useState(0);
  const [selectedStamp, setSelectedStamp] = useState<number | null>(null),
    [playing, setPlaying] = useState(false);
  const [radarRetry, setRadarRetry] = useState(0);
  const [mapIssue, setMapIssue] = useState<string | null>(null);
  const radarSupported = hasRadar(place);
  const [run, setRun] = useState<number | null>(null);
  const [clockTime, setClockTime] = useState(Date.now);
  const [runError, setRunError] = useState(false);
  const slots = React.useMemo(
    () => radarTimeline(radarSupported ? run : null, clockTime),
    [radarSupported, run, clockTime],
  );
  const nowSlot = slots[0];
  const frame =
    slots.find((slot) => slot.stamp === selectedStamp) ?? nowSlot ?? null;
  const radarError = runError || (run !== null && !slots.length);

  useEffect(() => {
    const tick = setInterval(() => setClockTime(Date.now()), 15000);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => {
    if (!radarSupported) return;
    let request: AbortController;
    let active = true;
    const refresh = async () => {
      request?.abort();
      const ac = new AbortController();
      request = ac;
      const timeout = setTimeout(() => ac.abort(), 14000);
      try {
        const next = await getForecastRun(ac.signal);
        if (!ac.signal.aborted) {
          setRun(next);
          setClockTime(Date.now());
          setRunError(false);
        }
      } catch {
        if (active && request === ac) setRunError(true);
      } finally {
        clearTimeout(timeout);
      }
    };
    void refresh();
    const poll = setInterval(refresh, 120000);
    return () => {
      active = false;
      clearInterval(poll);
      request?.abort();
    };
  }, [radarSupported, radarRetry]);
  const tz = forecast?.timezone || place.timezone || 'UTC';

  useEffect(() => {
    const ac = new AbortController();
    setForecast(null);
    setBusy(true);
    setError(null);
    getForecast(place, units, ac.signal)
      .then((d) => {
        if (!ac.signal.aborted) setForecast(d);
      })
      .catch(() => {
        if (!ac.signal.aborted)
          setError(
            'Could not load the forecast. Check your connection and try again.',
          );
      })
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false);
      });
    return () => ac.abort();
  }, [place, units, retry]);
  useEffect(() => {
    if (!playing || slots.length < 2) return;
    const timer = setInterval(
      () =>
        setSelectedStamp((previous) => {
          const index = slots.findIndex(
            (slot) => slot.stamp === (previous ?? nowSlot?.stamp),
          );
          return slots[(index + 1) % slots.length].stamp;
        }),
      1000,
    );
    return () => clearInterval(timer);
  }, [playing, slots, nowSlot]);
  useEffect(
    () => () => {
      clearTimeout(searchTimer.current);
      searchAbort.current?.abort();
      locationRequest.current++;
    },
    [],
  );

  function editSearch(q: string) {
    dismissResults();
    setQuery(q);
    if (q.trim().length >= 2) {
      searchTimer.current = setTimeout(() => doSearch(q), 300);
    }
  }
  function submitSearch() {
    if (results.length) {
      choose(results[0]);
      return;
    }
    selectFirst.current = true;
    if (!searching) doSearch(query);
  }
  function doSearch(input: string) {
    clearTimeout(searchTimer.current);
    if (input.trim().length < 2) {
      setSearchStatus('Enter at least two characters.');
      return;
    }
    searchAbort.current?.abort();
    const ac = new AbortController();
    searchAbort.current = ac;
    setResults([]);
    setSearchStatus('');
    setSearching(true);
    searchPlaces(input.trim(), ac.signal)
      .then((rows) => {
        if (!ac.signal.aborted) {
          if (selectFirst.current && rows.length) {
            choose(rows[0]);
            return;
          }
          setResults(rows);
          if (!rows.length) setSearchStatus('No matching places.');
        }
      })
      .catch((error) => {
        if (!ac.signal.aborted)
          setSearchStatus(
            error instanceof InvalidCoordinates
              ? error.message
              : 'Place search is unavailable. Try again.',
          );
      })
      .finally(() => {
        if (!ac.signal.aborted) setSearching(false);
      });
  }
  function choose(p: Place) {
    locationRequest.current++;
    setLocating(false);
    setLocationStatus('');
    dismissResults();
    setPlace(p);
    setQuery('');
    setSelectedStamp(null);
    setPlaying(false);
  }
  async function useMyLocation() {
    const id = ++locationRequest.current;
    setLocating(true);
    setLocationStatus('');
    try {
      const { latitude, longitude } = await deviceCoordinates();
      if (id !== locationRequest.current) return;
      // Approximate to the nearest ~110 m; no location is persisted.
      choose(
        currentPlace(Number(latitude.toFixed(3)), Number(longitude.toFixed(3))),
      );
    } catch (err) {
      if (id !== locationRequest.current) return;
      setLocationStatus(
        err instanceof LocationDenied
          ? 'Location access is blocked. Allow it in your browser or device settings, or search for a place.'
          : 'Could not get your location. Try again or search for a place.',
      );
    } finally {
      if (id === locationRequest.current) setLocating(false);
    }
  }
  useEffect(() => {
    if (!locationStatus) return;
    const timeout = setTimeout(() => setLocationStatus(''), 6500);
    return () => clearTimeout(timeout);
  }, [locationStatus]);

  function move(stamp: number | null) {
    setPlaying(false);
    setSelectedStamp(stamp);
  }
  function togglePlay() {
    setPlaying(!playing);
  }
  const reload = () => setRetry((x) => x + 1);

  return (
    <SafeAreaView style={s.safe} className="flex-1 bg-abyss">
      <Head>
        <title>Weatherline · Radar and forecast</title>
        <meta
          name="description"
          content="A radar-first weather app with interactive replay and local forecasts."
        />
      </Head>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={s.safe}
        contentContainerStyle={s.scroll}
      >
        <View style={[s.pageWidth, { paddingTop: 16 }]}>
          <XStack
            justifyContent="space-between"
            alignItems="center"
            gap={12}
            flexWrap="wrap"
          >
            <XStack alignItems="center" gap={9}>
              <View style={s.logo}>
                <CircleDot size={23} color={palette.dark} />
                <HoverValues values={['Weatherline']} />
              </View>
              <Txt size={25} strong>
                Weatherline
              </Txt>
            </XStack>
            <XStack gap={6}>
              <Action
                label="Imperial"
                accessibilityLabel="Imperial units"
                selected={units === 'fahrenheit'}
                onPress={() => setUnits('fahrenheit')}
              />
              <Action
                label="Metric"
                accessibilityLabel="Metric units"
                selected={units === 'celsius'}
                onPress={() => setUnits('celsius')}
              />
            </XStack>
          </XStack>
          {dropdownOpen && (
            <Pressable
              accessible={false}
              tabIndex={-1}
              onPress={dismissResults}
              style={[StyleSheet.absoluteFill, { zIndex: 1 }]}
            />
          )}
          <View
            className="mt-5"
            style={{ zIndex: 2 }}
            onLayout={({ nativeEvent: { layout } }) =>
              setDropdownTop(layout.y + layout.height + 4)
            }
          >
            <XStack gap={8} alignItems="center">
              <View
                style={s.searchField}
                onLayout={(e) => setFieldWidth(e.nativeEvent.layout.width)}
              >
                <TextInput
                  accessibilityLabel="Search for a place"
                  value={query}
                  onChangeText={editSearch}
                  onSubmitEditing={submitSearch}
                  returnKeyType="search"
                  placeholder="Place, address, ZIP, or coordinates"
                  placeholderTextColor={palette.muted}
                  style={s.input}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Use my location"
                  accessibilityState={{ busy: locating, disabled: locating }}
                  disabled={locating}
                  onPress={() => void useMyLocation()}
                  style={s.locate}
                >
                  {locating ? (
                    <ActivityIndicator color={palette.accent} />
                  ) : (
                    <Locate size={22} color={palette.accent} />
                  )}
                  <HoverValues
                    values={[locating ? 'Locating…' : 'Use my location']}
                  />
                </Pressable>
              </View>
              <Action
                label="Search"
                onPress={() => {
                  selectFirst.current = false;
                  doSearch(query);
                }}
                disabled={searching}
              />
            </XStack>
          </View>
          {dropdownOpen && (
            <ScrollView
              style={[s.dropdown, { top: dropdownTop, width: fieldWidth }]}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {searchStatus !== '' && (
                <View style={s.result} accessibilityLiveRegion="polite">
                  <Txt tone={palette.muted}>{searchStatus}</Txt>
                </View>
              )}
              {results.length > 0 && (
                <YStack>
                  {results.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => choose(p)}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        s.result,
                        pressed && { backgroundColor: palette.line },
                      ]}
                    >
                      <Txt strong textAlign="left">
                        {p.name}
                      </Txt>
                      <Txt size={13} tone={palette.muted} textAlign="left">
                        {[p.admin1, p.country].filter(Boolean).join(', ')}
                      </Txt>
                    </Pressable>
                  ))}
                </YStack>
              )}
            </ScrollView>
          )}
          <XStack
            alignItems="flex-end"
            justifyContent="space-between"
            gap={10}
            marginVertical={18}
            flexWrap="wrap"
          >
            <YStack gap={3}>
              <Txt size={32} strong selectable>
                {place.name}
              </Txt>
              <Txt tone={palette.muted} selectable>
                {[place.admin1, place.country].filter(Boolean).join(', ')}
              </Txt>
            </YStack>
          </XStack>
          <View style={s.columns}>
            <CurrentConditions
              data={forecast}
              busy={busy}
              error={error}
              units={units}
              refresh={reload}
            />
            <Surface>
              <View style={[s.map, wide && { height: 530 }]}>
                <RadarMap
                  place={place}
                  frame={frame}
                  enabled={frame !== null}
                  opacity={0.72}
                  onIssue={setMapIssue}
                />
              </View>
              {mapIssue !== null && (
                <View accessibilityLiveRegion="polite">
                  <Txt tone={palette.alert}>{mapIssue}</Txt>
                </View>
              )}
              {radarSupported && radarError && (
                <YStack gap={5}>
                  <Txt tone={palette.alert}>
                    Could not refresh the radar forecast.
                  </Txt>
                  <Action
                    label="Retry radar"
                    onPress={() => {
                      move(null);
                      setRadarRetry((v) => v + 1);
                    }}
                  />
                </YStack>
              )}
              {radarSupported && frame ? (
                <YStack gap={8}>
                  <XStack justifyContent="flex-end">
                    <Txt strong tone="#efc58e">
                      {frame === nowSlot ? 'Now · ' : ''}Forecast ·{' '}
                      {frameTime(frame.stamp, tz)}
                    </Txt>
                  </XStack>
                  <XStack alignItems="center" gap={8}>
                    <Action
                      icon={playing ? Pause : Play}
                      label={
                        playing
                          ? 'Pause radar animation'
                          : 'Play radar animation'
                      }
                      onPress={togglePlay}
                      disabled={slots.length < 2}
                    />
                    <RadarTimeline
                      slots={slots}
                      selected={frame.stamp}
                      tz={tz}
                      onSelect={(slot) =>
                        move(slot === nowSlot ? null : slot.stamp)
                      }
                    />
                  </XStack>
                </YStack>
              ) : radarSupported ? (
                radarError ? null : (
                  <Txt tone={palette.muted}>Loading radar frames…</Txt>
                )
              ) : (
                <Txt tone={palette.muted}>
                  Radar forecasts cover the contiguous U.S.
                </Txt>
              )}
            </Surface>
            {forecast && <ForecastCharts units={units} data={forecast} />}
          </View>
        </View>
        <YStack
          role="contentinfo"
          accessibilityLabel="Attributions"
          alignSelf="stretch"
          alignItems="center"
          marginTop={24}
          paddingVertical={20}
          backgroundColor={palette.panel}
          borderTopWidth={1}
          borderTopColor={palette.line}
        >
          <View style={[s.pageWidth, { gap: 6 }]}>
            <Txt tone={palette.muted} size={13}>
              Forecasts from Open-Meteo · Radar forecast from NOAA HRRR via Iowa
              Environmental Mesonet · Map from OpenFreeMap and OpenStreetMap
              contributors.
            </Txt>
            <XStack gap={12} flexWrap="wrap">
              {[
                [
                  'Search data © OpenStreetMap',
                  'https://www.openstreetmap.org/copyright',
                ],
                ['Forecast source', 'https://open-meteo.com/'],
                [
                  'Radar forecast source',
                  'https://mesonet.agron.iastate.edu/GIS/model.phtml',
                ],
                ['Map attribution', 'https://openfreemap.org/'],
              ].map(([name, url]) => (
                <Pressable
                  key={url}
                  accessibilityRole="link"
                  onPress={() => void Linking.openURL(url)}
                >
                  <Txt tone={palette.accent} size={13}>
                    {name}
                  </Txt>
                </Pressable>
              ))}
            </XStack>
          </View>
        </YStack>
      </ScrollView>
      {locationStatus !== '' && (
        <View
          style={s.toast}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          <Txt tone={palette.alert}>{locationStatus}</Txt>
        </View>
      )}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg },
  scroll: { alignItems: 'center' },
  pageWidth: { width: '100%', maxWidth: 1292, paddingHorizontal: 16 },
  columns: { gap: 14 },
  chartFrame: { flexDirection: 'row', marginRight: -16 },
  axisSidebar: {
    width: 60,
    flexShrink: 0,
    backgroundColor: '#172c37',
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderRightWidth: 1,
    borderRightColor: palette.line,
  },
  gridTick: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  axisValue: {
    flex: 1,
    paddingRight: 6,
    textAlign: 'right',
    fontSize: 11,
    lineHeight: 16,
    color: palette.muted,
  },
  chartBody: {
    flexGrow: 1,
    flexDirection: 'row',
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    overflow: 'hidden',
  },
  gridRule: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dotted',
    borderColor: 'rgba(222,238,248,0.21)',
  },
  chartColumns: { flexGrow: 1, flexDirection: 'row', paddingRight: 16 },
  infoButton: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  legendDialog: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
    gap: 12,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.panel,
  },
  forecastRowSpacing: { marginTop: 28 },
  cloudPlot: { flexDirection: 'row', width: '100%', height: 44 },
  rangeColumn: {
    paddingBottom: 8,
    flexGrow: 1,
    flexBasis: 124,
    minWidth: 124,
    alignItems: 'center',
    gap: 4,
  },
  forecastPeriod: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    marginHorizontal: 8,
    position: 'relative',
    zIndex: 1,
    alignItems: 'center',
    paddingTop: 6,
    gap: 4,
  },
  button: {
    paddingHorizontal: 12,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.line,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#172c37',
  },
  active: { backgroundColor: palette.accent, borderColor: palette.accent },
  logo: {
    width: 37,
    height: 37,
    borderRadius: 11,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdown: {
    position: 'absolute',
    left: 16,
    maxHeight: 300,
    zIndex: 3,
    backgroundColor: palette.panel,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 10,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.panel,
    borderColor: palette.line,
    borderWidth: 1,
    borderRadius: 10,
  },
  input: {
    color: palette.fg,
    minWidth: 0,
    minHeight: 44,
    paddingHorizontal: 12,
    flex: 1,
    fontSize: 16,
  },
  locate: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'absolute',
    bottom: 32,
    alignSelf: 'center',
    maxWidth: 440,
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.panel,
  },
  result: {
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  map: {
    height: 330,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#dce6e8',
  },
  section: { flex: 1, minWidth: 0 },
  timeline: { minWidth: 0, flexDirection: 'row', gap: 3 },
  tick: { flex: 1, minWidth: 0, height: 44, justifyContent: 'center' },
  tickLabel: {
    position: 'absolute',
    top: 27,
    left: 0,
    fontSize: 11,
    width: 60,
  },
  lastTickLabel: { left: 'auto', right: 0, textAlign: 'right' },
  tickBar: { height: 6, borderRadius: 4 },
});
