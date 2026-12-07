# Handoff

Stage 1 of inPlace, as it is in this repo. Product intent is [spec.md](spec.md). How to edit the code is [AGENTS.md](../AGENTS.md). Coupons, adult verification, shop subscriptions, and public ratings are in the spec only. They are not implemented.

The spec's stage-1 UI line (dark chrome, one red accent) is not what shipped. The app uses the six light themes below. The fog map stays dark. Do not restyle the app back to that spec line.

## What is built

Login, then onboarding, then the map (`App.tsx`).

- Sign-in buttons for Kakao, Naver, Apple, and Google appear when the matching public client id is set in `.env`. With no keys, those buttons explain that and the dev login still works.
- Dev login (`mock` provider) asks for a name and stores it only on this device. It is always on the login screen. Remove it from release builds.
- First launch asks to import geotagged photos. Imports are unrated: they clear fog and do not drop a pin.
- Camera saves the photo and the fix. The pin button saves the current fix with no photo. Both ask for in or out, a text memo, and an optional voice memo. A later visit is appended. It does not overwrite the earlier one.
- Pin filter is in, out, or all. The filter hides pins. It does not change the fog.
- Nothing is uploaded. The snapshot and the media files stay on the device.

### Fog map

MapLibre GL in a web view, OpenStreetMap raster tiles (`src/map`). Three levels, from `src/domain/constants.ts`:

| Ground | Behavior |
|---|---|
| Not visited | Dark silhouette |
| Visited | Grayscale within 60 m of a visit, an imported photo, or (only in "always" location mode) a track point |
| In pin | Theme accent, solid to about 70 m and faded out by 100 m |
| Out pin | Stays grayscale, with a black pin |

"Always" records the path (points at least 45 m apart, gaps over 400 m are not filled). "While using" reveals fog only where a photo or pin was saved. Expo Go cannot take background location; the watch stays in the foreground. A path recorded while the app is backgrounded needs a development build.

With no GPS (the browser, or permission denied) the map stands in Seongsu. That point can be moved to the map center.

### Themes

Six presets in `src/domain/themes.ts`. Default is lagoon.

| id | Name |
|---|---|
| `lagoon` | 라군 틸 + 아이보리 |
| `cobalt` | 코발트 + 바닐라 |
| `espresso` | 에스프레소 + 카멜 |
| `plum` | 플럼 + 라벤더 |
| `charcoal-mustard` | 차콜 + 머스터드 |
| `mulberry` | 멀베리 + 블러시 |

Settings lists those six, then a hue grid. Steps that fail 4.5 contrast on that preset's paper are hidden. The red family is not in the grid. Delete stays the muted brick `error` color.

The choice is device-wide, not per account. `themeId` and `accent` sit on the `inplace.db.v1` snapshot in AsyncStorage (localStorage on web). An unknown theme id loads as lagoon. A custom accent is kept only when it stays readable on that paper; otherwise the preset accent is used. The stored accent replaces `accent`, `pinIn`, and `onAccent`.

## Layout

```
App.tsx           login, then onboarding, then the map
src/ui            screens and sheets
src/domain        fog, visits, distance, themes (no React Native; this is what npm test runs)
src/data          AsyncStorage snapshot and media files
src/auth          social sign-in and the dev login
src/map           MapLibre web view
src/location      foreground watch; background only in a dev build
src/media         camera and library scan
app.json          permissions (do not hand-edit ios/ or android/)
```

## Run

Node 22 or newer.

```bash
npm install
npm test
npm run typecheck
npx expo start
```

`npm start` is the same dev server. Open the QR code in [Expo Go](https://expo.dev/go). Copy `.env.example` to `.env` only when you have public client ids. The example values are empty. Do not put a Naver or Apple secret in the app.

`npm run web` serves http://127.0.0.1:43123.

### Windows

`npm install`, `npm test`, `npm run typecheck`, and `npx expo start` run in PowerShell or Command Prompt. The npm scripts are Node, not bash.

`npm run ios` does not run on Windows. It needs macOS and Xcode. Use Expo Go on a phone, or `npm run android` with Android Studio.

Windows Firewall may prompt the first time the dev server or `npm run web` listens. Expo Go still cannot record a background path; on Windows that development build is `npx expo run:android`.

Files in git are LF. Leave Git's line-ending setting alone and do not commit a CRLF rewrite. `ios/` and `android/` are gitignored. Do not add a prebuild of those folders unless someone asked for it.

## Open before launch

- Shop subscription price and tiers are undecided (spec section 6-4).
- Remove the dev login from release builds.
- Apple and Naver need the auth code exchanged on a server. The app exchanges it on the device with the public client id and PKCE. Naver's profile request fails that way, and an Apple client secret must not ship in the app.
- Logout only clears the session id. Places, visits, photos, voice memos, and track points stay on the device until someone clears that user's memory.
- The app does not opt out of backups. The snapshot and the media files live in the app sandbox, so a phone backup can include the location history.
