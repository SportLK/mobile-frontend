# 📱 SportLK Mobile App

<p align="center">
  <strong>Discover events, build teams, and stay connected to sport in Sri Lanka.</strong>
</p>

SportLK is a cross-platform app for players, team managers, and event organizers. This repository contains the Expo and React Native client, which connects to the SportLK backend API.

## 🧰 Technology

| Layer | Technology |
| --- | --- |
| Mobile app | Expo SDK 58 · React Native · TypeScript · Expo Router |
| Live updates | Socket.IO client |
| API service | [NestJS backend](https://github.com/SportLK/backend) |
| Database | TiDB Cloud / MySQL, accessed by the backend |

The mobile app communicates with the backend API. It does not connect to the database directly.

## ✨ App capabilities

- Register, sign in, and store session tokens securely
- Manage player profiles, sports preferences, and role applications
- Browse community posts, interact with members, and receive notifications
- Register teams for tournaments, follow brackets, live scores and statistics
- Create teams with a logo, and tournaments with an image and start time, listed at once
- Run tournaments, registrations, schedules and live scoring as an organizer
- Use a light or dark theme, or follow the device (Profile or Settings → Appearance)

## 🎨 Colours

Every colour is in `src/theme/palette.ts`, once for light and once for dark. Make styles with `themedStyles((c) => ({ ... }))` and read single colours with `useColors()`, both from `src/theme/theme.tsx`. Colour codes do not belong in screens.

## 🚀 Run locally

### Requirements

- Node.js and npm
- Expo Go or an Android emulator / iOS simulator
- For iOS simulator builds, macOS with Xcode

Install dependencies:

```bash
npm ci
```

Start the [backend](https://github.com/SportLK/backend) on port 3000. In development the app finds it on the computer that runs Expo, so nothing needs configuring. To use a hosted backend instead, set `EXPO_PUBLIC_API_URL` to its `https://` address.

Start Expo:

```bash
npx expo start
```

Scan the QR code with Expo Go, or press `a` for Android, `i` for iOS, or `w` for the web preview.

### Available scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Expo development server |
| `npm run android` | Start Expo for Android |
| `npm run ios` | Start Expo for iOS |
| `npm run web` | Start the web preview |
| `npm run typecheck` | Check types |
| `npm test` | Run the tests |

## 📦 Release builds

A release only uses `EXPO_PUBLIC_API_URL`, fixed when the app is built. Set it to the public HTTPS address of the backend, including `/api/v1`, in the build environment (for EAS: `eas env:create`). See [.env.example](.env.example). Android blocks plain `http://` addresses in release builds.

Before the first store build, choose permanent app identifiers and add them to `app.json` as `android.package` and `ios.bundleIdentifier`.

## 🔗 SportLK repositories

- [Backend API](https://github.com/SportLK/backend)
- [Mobile app](https://github.com/SportLK/mobile-frontend)
- [Admin website](https://github.com/SportLK/web-admin-frontend)
- [Team integration guide](./TEAM_INTEGRATION_GUIDE.md)
