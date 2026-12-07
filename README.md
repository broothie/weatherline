# Weatherline
Radar-first weather for web, built with Expo Router, React Native Web, Tamagui and Tailwind via NativeWind. The initial forecast uses an approximate IP location from Cloudflare when available and falls back to Seattle. You can search for cities worldwide or use the location button for a device-based position. Across the contiguous U.S., the timeline starts at the current forecast frame and advances two hours in 15-minute steps. Use official warnings for weather safety decisions.

## Workspace layout

- `apps/client` contains the Expo Router app for browsers, Android, and iOS. Its MapLibre adapters live in `src/RadarMap.web.tsx` and `src/RadarMap.native.tsx`.
- `apps/api` contains the Cloudflare Worker. Its public `GET /api/v1/forecast` route accepts latitude, longitude, and units (`fahrenheit` or `celsius`) and calls Open-Meteo.
- `packages/weather` contains the shared forecast contract, runtime validation, and radar coverage logic. Both workspaces import it as `@weatherline/weather`.

## Local development

Use Node 24.22 or later in the 24.x series and npm. Run `npm ci` at the repository root. Start `npm run api` in one terminal and `npm run web` in another. The browser uses the local Worker on port 8787. Run `npm test` and `npm run typecheck` from the root.

## Formatting

Run `npm run format` from the repository root to format TypeScript, TSX, and JavaScript across all workspaces. Use `npm run format:check` for a read-only check. A normal `npm ci` installs the pre-commit hook, which formats staged files and preserves unstaged edits. In VS Code, install the workspace-recommended Prettier extension to format on save.

## Web builds

Run `npm run build` to export the web client and bundle it with the Worker. Cloudflare serves the SPA and routes `/api/*` to the Worker on the same origin. The Cloudflare build output is under `apps/api/.cloudflare/output/`.

For a separate static host (including the private Site), set `EXPO_PUBLIC_API_ORIGIN` to the absolute HTTPS origin of a running API **before** running `npm run build:web`. Serve `apps/client/dist/` over HTTP(S). Expo embeds this public URL in the client bundle.

## Mobile

Use `npm run android` or `npm run ios` with the appropriate native toolchain. Native MapLibre requires an Expo development build. Set `EXPO_PUBLIC_API_ORIGIN` in `apps/client/.env.local` or the build environment to an API URL reachable from the device. For example, the Android emulator reaches the development machine at `http://10.0.2.2:8787`; use a reachable HTTPS origin for physical devices and release builds. Set your package and bundle IDs before distribution.

## Data and limitations
- [Open-Meteo](https://open-meteo.com/) forecasts and place search. Hosted free access is for noncommercial use with request limits; check terms before launching beyond that. Forecast and radar requests are independent.
- [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/GIS/model.phtml) serves NOAA HRRR simulated reflectivity tiles for the radar forecast.
- [OpenFreeMap](https://openfreemap.org/) map styling and hosted tiles; © OpenStreetMap contributors. Preserve attribution when changing basemaps.
- No app account or ads. Use my location is optional, foreground-only, and requires browser or OS permission. The forecast API forwards approximate coordinates to Open-Meteo. The client requests radar forecast tiles from Iowa State. The hosted private Site uses ChatGPT sign-in. No warning feed, push alerts, nowcast, or offline coverage in this version.

## TODO

- [ ] Expand coverage outside the U.S., including radar forecasts for non-US locations.
- [ ] Add user accounts.
- [ ] Let users save locations.
