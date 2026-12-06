# Weatherline
Radar-first weather for web, built with Expo Router, React Native Web, Tamagui and Tailwind via NativeWind. Bend is the default; you can search for cities worldwide and switch °F/°C. The map plays or scrubs about an hour of observed NOAA precipitation radar in covered U.S. regions, including Hawaiʻi. It is not a forecast of storm movement and is not suitable as the only source for weather safety decisions.

## Workspace layout

- `apps/client` contains the Expo Router app for browsers, Android, and iOS. Its MapLibre adapters live in `src/RadarMap.web.tsx` and `src/RadarMap.native.tsx`.
- `apps/api` contains the Cloudflare Worker. Its public `GET /api/v1/forecast` route accepts latitude, longitude, and units (`fahrenheit` or `celsius`) and calls Open-Meteo.
- `packages/weather` contains the shared forecast contract, runtime validation, and radar coverage logic. Both workspaces import it as `@weatherline/weather`.

## Local development

Use Node 24.22 or later in the 24.x series and npm. Run `npm ci` at the repository root. Start `npm run api` in one terminal and `npm run web` in another. The browser uses the local Worker on port 8787. Run `npm test` and `npm run typecheck` from the root.

## Web builds

Run `npm run build` to export the web client and bundle it with the Worker. Cloudflare serves the SPA and routes `/api/*` to the Worker on the same origin. The Cloudflare build output is under `apps/api/.cloudflare/output/`.

For a separate static host (including the private Site), set `EXPO_PUBLIC_API_ORIGIN` to the absolute HTTPS origin of a running API **before** running `npm run build:web`. Serve `apps/client/dist/` over HTTP(S). Expo embeds this public URL in the client bundle.

## Mobile

Use `npm run android` or `npm run ios` with the appropriate native toolchain. Native MapLibre requires an Expo development build. Set `EXPO_PUBLIC_API_ORIGIN` in `apps/client/.env.local` or the build environment to an API URL reachable from the device. For example, the Android emulator reaches the development machine at `http://10.0.2.2:8787`; use a reachable HTTPS origin for physical devices and release builds. Set your package and bundle IDs before distribution.

## Data and limitations
- [Open-Meteo](https://open-meteo.com/) forecasts and place search. Hosted free access is for noncommercial use with request limits; check terms before launching beyond that. Forecast and radar requests are independent.
- [NOAA / NWS](https://radar.weather.gov/) time-enabled reflectivity, observed history only. The app reads the latest available catalog frames for the selected area and uses their observation times for playback. Coverage is approximate and transparent pixels can mean either no detectable precipitation or missing coverage. Public endpoints come without a production availability guarantee.
- [OpenFreeMap](https://openfreemap.org/) map styling and hosted tiles; © OpenStreetMap contributors. Preserve attribution when changing basemaps.
- No app account or ads. Use my location is optional, foreground-only, and requires browser or OS permission. The forecast API forwards approximate coordinates to Open-Meteo. The client queries NOAA directly for radar. The hosted private Site uses ChatGPT sign-in. No warning feed, push alerts, nowcast, or offline coverage in this version.
