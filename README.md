# Weatherline
Radar-first weather for web, built with Expo Router, React Native Web, Tamagui and Tailwind via NativeWind. Bend is the default; you can search for cities worldwide and switch °F/°C. The map plays or scrubs about an hour of observed NOAA precipitation radar in covered U.S. regions, including Hawaiʻi. It is not a forecast of storm movement and is not suitable as the only source for weather safety decisions.

## Run the web app
Requires Node >=20.19, npm, and a WebGL-capable browser. No service keys required.

```sh
npm ci
npm run web
npm run typecheck
npm test
npm run build:web
```

The last command writes the static web build into `dist/`. Serve that directory over HTTP(S), not file://. See the limits below before hosting a public/commercial deployment.

## Mobile
The shared route, search, forecast cards, unit switching, and playback controls are in `app/`; service clients/time helpers are in `src/data.ts`. The map uses separate platform adapters: MapLibre GL JS on web and MapLibre React Native on native. The native MapLibre dependency needs a development build, not Expo Go. With the Expo Android/iOS toolchain, start with `npx expo run:android` or `npx expo run:ios` (macOS for iOS). Set your own package and bundle IDs before distributing. Native device testing is separate from web export.

## Data and limitations
- [Open-Meteo](https://open-meteo.com/) forecasts and place search. Hosted free access is for noncommercial use with request limits; check terms before launching beyond that. Forecast and radar requests are independent.
- [NOAA / NWS](https://radar.weather.gov/) time-enabled reflectivity, observed history only. The app reads the latest available catalog frames for the selected area and uses their observation times for playback. Coverage is approximate and transparent pixels can mean either no detectable precipitation or missing coverage. Public endpoints come without a production availability guarantee.
- [OpenFreeMap](https://openfreemap.org/) map styling and hosted tiles; © OpenStreetMap contributors. Preserve attribution when changing basemaps.
- No app account, ads, or dedicated backend. Use my location is optional, foreground-only, and requires browser or OS permission. Approximate coordinates are sent to Open-Meteo and NOAA for the forecast and radar, not saved by Weatherline. The hosted private Site uses ChatGPT sign-in. No warning feed, push alerts, nowcast, or offline coverage in this version.
