import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Head from 'expo-router/head';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, XStack, YStack } from 'tamagui';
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
  onPress,
  selected = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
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
      <Txt tone={selected ? palette.dark : palette.fg} strong size={14}>
        {label}
      </Txt>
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
function ForecastCards({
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
  const start = hourlyStart(data),
    [label, glyph] = condition(data.current.weather_code);
  return (
    <YStack gap={12}>
      <Surface>
        <Kicker>CURRENT CONDITIONS</Kicker>
        <XStack alignItems="center" gap={12}>
          <Txt size={48} strong>
            {degree(data.current.temperature_2m)}
          </Txt>
          <Txt size={34} tone={palette.accent}>
            {glyph}
          </Txt>
        </XStack>
        <Txt size={19} strong>
          {label}
        </Txt>
        <Txt tone={palette.muted}>
          Feels like {degree(data.current.apparent_temperature)} · Humidity{' '}
          {pop(data.current.relative_humidity_2m)}
        </Txt>
        <Txt tone={palette.muted}>
          Wind {Math.round(data.current.wind_speed_10m)}{' '}
          {units === 'fahrenheit' ? 'mph' : 'km/h'}
        </Txt>
      </Surface>
      <Surface>
        <Kicker>NEXT 12 HOURS</Kicker>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {data.hourly.time.slice(start, start + 12).map((time, j) => {
            const i = start + j,
              [name, icon] = condition(data.hourly.weather_code[i]);
            const h = Number(time.slice(11, 13));
            return (
              <YStack
                key={time + i}
                alignItems="center"
                gap={3}
                padding={8}
                minWidth={60}
                backgroundColor="#142b36"
                borderRadius={10}
                accessible
                accessibilityLabel={`${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}, ${name}, ${degree(data.hourly.temperature_2m[i])}, ${pop(data.hourly.precipitation_probability[i])} chance of precipitation`}
              >
                <Txt size={13} tone={palette.muted}>
                  {j === 0 ? 'Now' : (h % 12 || 12) + (h >= 12 ? ' PM' : ' AM')}
                </Txt>
                <Txt size={22} tone={palette.accent}>
                  {icon}
                </Txt>
                <Txt strong>{degree(data.hourly.temperature_2m[i])}</Txt>
                <Txt size={13} tone={palette.muted}>
                  {pop(data.hourly.precipitation_probability[i])}
                </Txt>
              </YStack>
            );
          })}
        </ScrollView>
      </Surface>
      <Surface>
        <Kicker>7-DAY FORECAST</Kicker>
        {data.daily.time.map((day, i) => {
          const [name, icon] = condition(data.daily.weather_code[i]);
          const label =
            i === 0
              ? 'Today'
              : new Intl.DateTimeFormat('en-US', {
                  weekday: 'short',
                  timeZone: 'UTC',
                }).format(new Date(day + 'T12:00:00Z'));
          return (
            <XStack
              key={day}
              alignItems="center"
              justifyContent="space-between"
              gap={8}
              minHeight={34}
              accessible
              accessibilityLabel={`${label}, ${name}, low ${degree(data.daily.temperature_2m_min[i])}, high ${degree(data.daily.temperature_2m_max[i])}, ${pop(data.daily.precipitation_probability_max[i])} chance of precipitation`}
            >
              <YStack minWidth={54}>
                <Txt strong>{label}</Txt>
              </YStack>
              <YStack minWidth={32}>
                <Txt size={20} tone={palette.accent}>
                  {icon}
                </Txt>
              </YStack>
              <YStack flex={1}>
                <Txt size={13} tone={palette.muted}>
                  {pop(data.daily.precipitation_probability_max[i])}
                </Txt>
              </YStack>
              <Txt tone={palette.muted}>
                {degree(data.daily.temperature_2m_min[i])}
              </Txt>
              <Txt strong>{degree(data.daily.temperature_2m_max[i])}</Txt>
            </XStack>
          );
        })}
      </Surface>
    </YStack>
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
      setSearchStatus('Enter at least two letters.');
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
      .catch(() => {
        if (!ac.signal.aborted)
          setSearchStatus('Place search is unavailable. Try again.');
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
          ? 'Location access is blocked. Allow it in your browser or device settings, or search for a city.'
          : 'Could not get your location. Try again or search for a city.',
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
      <ScrollView style={s.safe} contentContainerStyle={s.scroll}>
        <View style={s.max}>
          <XStack
            justifyContent="space-between"
            alignItems="center"
            gap={12}
            flexWrap="wrap"
          >
            <XStack alignItems="center" gap={9}>
              <View style={s.logo}>
                <Txt tone={palette.dark} size={23} strong>
                  ◉
                </Txt>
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
          <View className="mt-5" style={s.searchBox}>
            <XStack gap={8} alignItems="center">
              <View style={s.searchField}>
                <TextInput
                  accessibilityLabel="Search for a city"
                  value={query}
                  onChangeText={editSearch}
                  onSubmitEditing={doSearch}
                  returnKeyType="search"
                  placeholder="Search for a city"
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
                    <Txt size={23} tone={palette.accent}>
                      ⌖
                    </Txt>
                  )}
                </Pressable>
              </View>
              <Action
                label={searching ? 'Searching…' : 'Search'}
                onPress={doSearch}
                disabled={searching}
              />
            </XStack>
            {searchStatus !== '' && (
              <View accessibilityLiveRegion="polite">
                <Txt tone={palette.muted}>{searchStatus}</Txt>
              </View>
            )}
            {results.length > 0 && (
              <YStack gap={4}>
                {results.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => choose(p)}
                    accessibilityRole="button"
                    style={s.result}
                  >
                    <Txt strong>{p.name}</Txt>
                    <Txt size={13} tone={palette.muted}>
                      {[p.admin1, p.country].filter(Boolean).join(', ')}
                    </Txt>
                  </Pressable>
                ))}
              </YStack>
            )}
          </View>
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
          <View
            style={[
              s.columns,
              wide && { flexDirection: 'row', alignItems: 'flex-start' },
            ]}
          >
            <View style={[s.mapColumn, wide && { flex: 1, minWidth: 0 }]}>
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
                        label={playing ? 'Ⅱ' : '▶'}
                        accessibilityLabel={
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
            </View>
            <View style={wide ? { width: 340 } : undefined}>
              <ForecastCards
                data={forecast}
                busy={busy}
                error={error}
                units={units}
                refresh={reload}
              />
            </View>
          </View>
          <View style={s.credits}>
            <Txt tone={palette.muted} size={13}>
              Forecasts from Open-Meteo · Radar forecast from NOAA HRRR via Iowa
              Environmental Mesonet · Map from OpenFreeMap and OpenStreetMap
              contributors.
            </Txt>
            <XStack gap={12} flexWrap="wrap">
              {[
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
        </View>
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
  scroll: { padding: 16, alignItems: 'center' },
  max: { width: '100%', maxWidth: 1260 },
  columns: { gap: 14 },
  mapColumn: { alignSelf: 'stretch' },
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
  searchBox: { gap: 8 },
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
    padding: 10,
    borderColor: palette.line,
    borderWidth: 1,
    borderRadius: 9,
    backgroundColor: palette.panel,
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
    width: 40,
  },
  lastTickLabel: { left: 'auto', right: 0, textAlign: 'right' },
  tickBar: { height: 6, borderRadius: 4 },
  credits: { marginTop: 18, marginBottom: 16, gap: 5 },
});
