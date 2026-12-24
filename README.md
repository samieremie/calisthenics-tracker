# Calisthenics Tracker

Working title. Offline iPhone and Android app for calisthenics programs, progress and body weight.
The full design is in [PLAN.md](PLAN.md).

## Install on your iPhone (TestFlight)

Follow [docs/TESTFLIGHT.md](docs/TESTFLIGHT.md). It needs only a browser.

## Run on your phone (Expo Go)

Needs Node 22.13 or newer, on a computer on the same Wi-Fi as your phone.

```bash
npm install
npx expo start
```

Scan the QR code with the iPhone Camera. Your Expo Go must support SDK 58.

## Checks

```bash
npm run verify       # types, lint, tests, and an iOS bundle build
npm test
```

## Changing the database

Edit `src/db/schema.ts`, then run `npm run db:generate`. Commit the generated `drizzle/` files.
