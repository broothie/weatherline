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
  Droplet,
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
  TemperatureTrace,
} from '../src/TemperatureGradient';
import RadarMap from '../src/RadarMap';
import {
  BEND,
  Place,
  Forecast,
  Units,
  condition,
  frameTime,
  getForecast,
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
}: {
  children: React.ReactNode;
  tone?: string;
  size?: number;
  strong?: boolean;
}) {
  return (
    <Text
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
    </Pressable>
  );
}
function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <Text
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
          <Icon size={22} color={palette.accent} />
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

const precipColors = {
  Rain: '#499eff',
  Snow: '#ffffff',
  Hail: '#ff575e',
  Drizzle: '#53dbce',
  Freezing: '#ca91ff',
  Thunderstorm: '#ffbd63',
  'Type unknown': '#c6b9a7',
  Dry: palette.line,
  Unavailable: '#737782',
};
type PrecipType = keyof typeof precipColors;
const wetCodes: Partial<Record<number, PrecipType>> = {
  51: 'Drizzle',
  53: 'Drizzle',
  55: 'Drizzle',
  56: 'Freezing',
  57: 'Freezing',
  61: 'Rain',
  63: 'Rain',
  65: 'Rain',
  66: 'Freezing',
  67: 'Freezing',
  71: 'Snow',
  73: 'Snow',
  75: 'Snow',
  77: 'Snow',
  80: 'Rain',
  81: 'Rain',
  82: 'Rain',
  85: 'Snow',
  86: 'Snow',
  95: 'Thunderstorm',
  96: 'Hail',
  97: 'Thunderstorm',
  99: 'Hail',
};
type PrecipSample = { amount: number; type: PrecipType };

function skyShade(cover: number | null) {
  if (cover === null) return 'transparent';
  const gray = Math.round(235 - cover * 1.72);
  return `rgb(${gray}, ${gray}, ${gray})`;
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
            </Pressable>
          </XStack>
          <ScrollView style={{ flexGrow: 0 }}>
            <YStack gap={5}>
              <Txt size={12} tone={palette.muted}>
                Temperature · °{units === 'fahrenheit' ? 'F' : 'C'}
              </Txt>
              <View style={{ height: 8, borderRadius: 4, overflow: 'hidden' }}>
                <TemperatureGradient />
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
                forecast or one hour from midnight in the daily forecast.
                Brighter shades indicate heavier precipitation.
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
                    />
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
                  />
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
      </Pressable>
    </XStack>
  );
}

// Open-Meteo timestamps accumulations at the end of each interval.
// Treat local clock strings as a fixed-offset grid, independent of the device zone.
function precipitationSeries(
  times: string[],
  amounts: (number | null)[] | undefined,
  codes: (number | null)[] | undefined,
) {
  const series = new Map<number, PrecipSample>();
  times.forEach((time, i) => {
    const amount = amounts?.[i];
    if (amount == null) return;
    const code = codes?.[i];
    const type =
      amount === 0
        ? 'Dry'
        : ((code == null ? undefined : wetCodes[code]) ?? 'Type unknown');
    series.set(Date.parse(time + 'Z'), { amount, type });
  });
  return series;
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

function ForecastColumn({
  temperatures,
  label,
  code,
  rain,
  precipitation,
  cloudCover,
  units,
  low,
  high,
  min,
  max,
}: {
  label: string;
  code: number;
  rain: number | null;
  temperatures: (number | null)[];
  precipitation: (PrecipSample | null)[];
  cloudCover: (number | null)[];
  units: Units;
  low: number;
  high: number;
  min: number;
  max: number;
}) {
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
  const amounts = precipitation.map((sample) =>
    sample ? `${sample.amount} ${sample.type}` : 'unavailable',
  );
  const precipitationLabel = `Precipitation in millimeters per ${minutes} minutes: ${amounts.join(', ')}`;
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${name}, ${pop(rain)} chance of precipitation, low ${degree(low)}, high ${degree(high)}. ${coverLabel} ${coverPercent === null ? 'unavailable' : pop(coverPercent)}. ${precipitationLabel}. Hourly cloud cover: ${cloudCover.map((value) => (value === null ? 'unavailable' : value + '%')).join(', ')}`}
      style={s.rangeColumn}
    >
      <Txt size={14} strong>
        {label}
      </Txt>
      <Icon size={20} color={palette.accent} />
      <Txt size={14} strong>
        {degree(high)}
      </Txt>
      <TemperatureTrace
        samples={temperatures}
        min={min}
        max={max}
        units={units}
      />
      <Txt size={14} tone={palette.muted}>
        {degree(low)}
      </Txt>
      <View style={s.forecastStrip}>
        {cloudCover.map((cover, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: skyShade(cover) }} />
        ))}
      </View>
      <XStack alignItems="center" gap={3}>
        <Cloud size={12} color={palette.muted} />
        <Txt size={13} tone={palette.muted}>
          {pop(coverPercent)}
        </Txt>
      </XStack>
      <View style={[s.forecastStrip, { gap: minutes === 15 ? 2 : 0 }]}>
        {precipitation.map((sample, i) => {
          const rate = ((sample?.amount ?? 0) * 60) / minutes;
          const opacity =
            rate > 0 && rate < 1 ? 0.72 : rate >= 1 && rate < 4 ? 0.87 : 1;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                opacity,
                backgroundColor: precipColors[sample?.type ?? 'Unavailable'],
              }}
            />
          );
        })}
      </View>
      <XStack alignItems="center" gap={3}>
        <Droplet size={12} color={palette.muted} />
        <Txt size={13} tone={palette.muted}>
          {pop(rain)}
        </Txt>
      </XStack>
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
  const quarterRain = precipitationSeries(
    quarterHours?.time ?? [],
    quarterHours?.precipitation,
    quarterHours?.weather_code,
  );
  const hourlyRain = precipitationSeries(
    hourly.time,
    hourly.precipitation,
    hourly.weather_code,
  );
  const skyByTime = new Map(
    hourly.time.map((time, i) => [time, hourly.cloud_cover?.[i] ?? null]),
  );
  const hours = hourly.time.slice(start, start + 12);
  const visibleDays = daily.time
    .map((day, i) => (hours.some((time) => time.startsWith(day)) ? i : -1))
    .filter((i) => i >= 0);
  const hourlyMin = Math.min(
    ...visibleDays.map((i) => daily.temperature_2m_min[i]),
  );
  const hourlyMax = Math.max(
    ...visibleDays.map((i) => daily.temperature_2m_max[i]),
  );
  const weeklyLow = Math.min(...daily.temperature_2m_min);
  const weeklyHigh = Math.max(...daily.temperature_2m_max);
  return (
    <>
      <Surface>
        <ForecastHeading title="Next 12 hours" onShowLegend={showLegend} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chartColumns}
        >
          {hours.map((time, j) => {
            const i = start + j;
            const hour = Number(time.slice(11, 13));
            const temps = sampleWindow(quarterTemperatures, time, 4, 15);
            const readings = temps.filter((t): t is number => t !== null);
            const low = Math.min(...readings),
              high = Math.max(...readings);
            return (
              <ForecastColumn
                temperatures={temps}
                units={units}
                key={time + i}
                label={
                  j === 0
                    ? 'Now'
                    : (hour % 12 || 12) + (hour >= 12 ? ' PM' : ' AM')
                }
                code={hourly.weather_code[i]}
                precipitation={precipitationSlots(quarterRain, time, 4, 15)}
                cloudCover={[hourly.cloud_cover?.[i] ?? null]}
                rain={hourly.precipitation_probability[i]}
                low={low}
                high={high}
                min={Math.min(hourlyMin, low)}
                max={Math.max(hourlyMax, high)}
              />
            );
          })}
        </ScrollView>
      </Surface>
      <Surface>
        <ForecastHeading title="7-day forecast" onShowLegend={showLegend} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chartColumns}
        >
          {daily.time.map((day, i) => (
            <ForecastColumn
              temperatures={sampleWindow(temperatures, day + 'T00:00', 24, 60)}
              units={units}
              key={day}
              label={
                i === 0
                  ? 'Today'
                  : new Intl.DateTimeFormat('en-US', {
                      weekday: 'short',
                      timeZone: 'UTC',
                    }).format(new Date(day + 'T12:00:00Z'))
              }
              code={daily.weather_code[i]}
              precipitation={precipitationSlots(
                hourlyRain,
                day + 'T00:00',
                24,
                60,
              )}
              cloudCover={Array.from(
                { length: 24 },
                (_, hour) =>
                  skyByTime.get(`${day}T${String(hour).padStart(2, '0')}:00`) ??
                  null,
              )}
              rain={daily.precipitation_probability_max[i]}
              low={daily.temperature_2m_min[i]}
              high={daily.temperature_2m_max[i]}
              min={weeklyLow}
              max={weeklyHigh}
            />
          ))}
        </ScrollView>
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
      new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: tz,
      }),
    [tz],
  );
  const stride = Math.max(
    1,
    Math.ceil((slots.length * 42) / Math.max(1, width)),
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
        const label = isNow ? 'Now' : clock.format(time).split(/\s/)[0];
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
            {showLabel && (
              <Text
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
  const [place, setPlace] = useState<Place>(BEND),
    [units, setUnits] = useState<Units>('fahrenheit');
  const [query, setQuery] = useState(''),
    [results, setResults] = useState<Place[]>([]),
    [searchStatus, setSearchStatus] = useState(''),
    [searching, setSearching] = useState(false);
  const [dropdownTop, setDropdownTop] = useState(0);
  const dropdownOpen = results.length > 0 || searchStatus !== '';
  function dismissResults() {
    setResults([]);
    setSearchStatus('');
  }
  useEffect(() => {
    if (!dropdownOpen || typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissResults();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dropdownOpen]);
  const searchAbort = useRef<AbortController | null>(null);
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
      searchAbort.current?.abort();
      locationRequest.current++;
    },
    [],
  );

  function editSearch(q: string) {
    searchAbort.current?.abort();
    setSearching(false);
    setQuery(q);
    setResults([]);
    setSearchStatus('');
  }
  function doSearch() {
    if (query.trim().length < 2) {
      setSearchStatus('Enter at least two characters.');
      return;
    }
    searchAbort.current?.abort();
    const ac = new AbortController();
    searchAbort.current = ac;
    setResults([]);
    setSearchStatus('');
    setSearching(true);
    searchPlaces(query.trim(), ac.signal)
      .then((rows) => {
        if (!ac.signal.aborted) {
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
    searchAbort.current?.abort();
    setSearching(false);
    setPlace(p);
    setResults([]);
    setQuery('');
    setSearchStatus('');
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
              </View>
              <Txt size={25} strong>
                Weatherline
              </Txt>
            </XStack>
            <XStack gap={6}>
              <Action
                label="°F"
                accessibilityLabel="Fahrenheit"
                selected={units === 'fahrenheit'}
                onPress={() => setUnits('fahrenheit')}
              />
              <Action
                label="°C"
                accessibilityLabel="Celsius"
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
              <View style={s.searchField}>
                <TextInput
                  accessibilityLabel="Search for a place"
                  value={query}
                  onChangeText={editSearch}
                  onSubmitEditing={doSearch}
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
                </Pressable>
              </View>
              <Action
                label={searching ? 'Searching…' : 'Search'}
                onPress={doSearch}
                disabled={searching}
              />
            </XStack>
          </View>
          {dropdownOpen && (
            <ScrollView
              style={[s.dropdown, { top: dropdownTop }]}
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
                      <Txt strong>{p.name}</Txt>
                      <Txt size={13} tone={palette.muted}>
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
              <Txt size={32} strong>
                {place.name}
              </Txt>
              <Txt tone={palette.muted}>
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
          <YStack style={s.pageWidth} gap={6}>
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
          </YStack>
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
  chartColumns: { flexGrow: 1, flexDirection: 'row' },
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
  forecastStrip: {
    flexDirection: 'row',
    width: '92%',
    height: 7,
    borderRadius: 2,
    overflow: 'hidden',
  },
  rangeColumn: {
    flexGrow: 1,
    flexBasis: 52,
    minWidth: 52,
    alignItems: 'center',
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
    right: 16,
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
  result: { paddingHorizontal: 12, paddingVertical: 8 },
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
    width: 40,
  },
  lastTickLabel: { left: 'auto', right: 0, textAlign: 'right' },
  tickBar: { height: 6, borderRadius: 4 },
});
