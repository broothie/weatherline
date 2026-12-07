export const precipColors = {
  Rain: '#499eff',
  Snow: '#ffffff',
  Hail: '#ff575e',
  Drizzle: '#53dbce',
  Freezing: '#ca91ff',
  Thunderstorm: '#ffbd63',
  'Type unknown': '#c6b9a7',
  Dry: '#263843',
  Unavailable: '#737782',
};
type PrecipType = keyof typeof precipColors;
export const wetCodes: Partial<Record<number, PrecipType>> = {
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
export type PrecipSample = {
  amount: number;
  layers: { type: PrecipType; amount: number }[];
};
type Source = {
  time: string[];
  weather_code?: (number | null)[];
  precipitation?: (number | null)[];
  rain?: (number | null)[];
  showers?: (number | null)[];
  snowfall?: (number | null)[];
  hail?: (number | null)[];
};

// The timestamp marks the end of each accumulation interval.
export function precipitationSeries(source?: Source) {
  const series = new Map<number, PrecipSample>();
  source?.time.forEach((time, i) => {
    const total = source.precipitation?.[i];
    if (total == null) return;
    const condition =
      wetCodes[source.weather_code?.[i] ?? -1] ?? 'Type unknown';
    const liquidType =
      condition === 'Drizzle' ||
      condition === 'Freezing' ||
      condition === 'Thunderstorm'
        ? condition
        : 'Rain';
    const layers: PrecipSample['layers'] = [];
    function add(type: PrecipType, amount: number) {
      if (amount > 0) layers.push({ type, amount });
    }
    if (total > 0) {
      add(liquidType, (source.rain?.[i] ?? 0) + (source.showers?.[i] ?? 0));
      // Open-Meteo defines 7 cm of snowfall as 10 mm liquid equivalent.
      add('Snow', ((source.snowfall?.[i] ?? 0) * 10) / 7);
      add('Hail', source.hail?.[i] ?? 0);
      const sum = layers.reduce((acc, layer) => acc + layer.amount, 0);
      if (sum > total) {
        for (const layer of layers) layer.amount *= total / sum;
      } else if (total - sum > 1e-8) {
        add(layers.length ? 'Type unknown' : condition, total - sum);
      }
    }
    series.set(Date.parse(time + 'Z'), { amount: total, layers });
  });
  return series;
}
