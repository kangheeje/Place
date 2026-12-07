# inPlace

가본 곳만 드러나는 개인 지도입니다. 안 가본 곳은 어두운 실루엣이고, 방문한 곳은 회색 지도가 되며, **인**으로 남긴 자리만 색이 살아납니다.

A private fog-of-war map of places you have actually been. Unvisited ground is a dark silhouette, the way a GTA minimap hides the city. Visited ground turns grayscale. Around an **in** pin the real map color fades in, full color within about 70 m and gone by 100 m. **Out** pins stay gray and black. Nothing is uploaded. Photos, voice memos, and the path stay on the device.

## What this repository does

- Save a place from the camera or from a pin, with a text memo and an optional voice memo. A later visit is appended. It does not overwrite the earlier one.
- Import geotagged photos as unrated memories. They clear fog and do not drop a pin.
- Filter the pins (in, out, all) without changing the fog.
- Pick a two-tone theme, or override the accent from a hue grid. Lagoon teal on ivory is the default. Delete stays a muted brick. Old theme ids migrate to the default.
- Sign in with Kakao, Naver, Apple, or Google when those public client ids are set. Without them, a dev login on this device is enough. Client secrets are not shipped in the app.

Nearby coupons, mission-style ad icons, and an owner subscription dashboard are not in this codebase.

## Stack

Expo SDK 58, React Native, TypeScript. The map is MapLibre GL inside a web view, on OpenStreetMap raster tiles. Records live in AsyncStorage. Photo and voice files live in the app documents folder (IndexedDB on web). Domain rules (fog, visits, distance) are plain TypeScript and run under Vitest.

## Run

Node 22 or newer.

```bash
npm install
npm test
npm start
```

Open the dev server QR in [Expo Go](https://expo.dev/go). `npm run ios` and `npm run android` need a Mac or an Android emulator. For the browser:

```bash
npm run web
```

That serves [http://127.0.0.1:43123](http://127.0.0.1:43123). With no GPS, the app stands in Seongsu and you can move that point to the map center.

Copy `.env.example` to `.env` only if you have social client ids. The example file is empty. A Naver client secret belongs on a server, not in the app.

## Tests

```bash
npm test
npm run typecheck
```

## Screenshots

Lagoon teal, the default theme. The shutter and the selected filter use the accent. Out of the visited patch, the city stays a dark silhouette.

![Map in lagoon teal](docs/screenshots/map-lagoon.png)

Mulberry on blush. The fog levels do not change with the theme.

![Map in mulberry](docs/screenshots/map-mulberry.png)

A custom cobalt accent on the lagoon paper. The surface stays. The pins and buttons take the chosen color.

![Map with a custom cobalt accent](docs/screenshots/map-cobalt.png)

Settings lists the six presets, then a point-color grid. Pale steps that would fail contrast are hidden. The red family is not offered.

![Theme list](docs/screenshots/settings-themes.png)

![Accent grid](docs/screenshots/accent-grid.png)

## License

MIT. See [LICENSE](LICENSE).
