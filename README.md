# Khazana

Khazana (खज़ाना — "treasure"): offline-first, encrypted vault for cards, IDs and documents. React Native + Expo (CNG).

Full plan: [docs/PLAN.md](docs/PLAN.md)

## Requirements

- Node 20+ (tested on 24), npm
- Android: Android Studio SDK, JDK 17/21 (`JAVA_HOME` → Android Studio `jbr`)
- iOS: EAS Build (`eas build --profile development --platform ios`) — no Mac required

## Scripts

| Command             | What                                                |
| ------------------- | --------------------------------------------------- |
| `npm run android`   | Build + install Android dev client, start Metro     |
| `npm start`         | Start Metro for an installed dev client             |
| `npm run prebuild`  | Regenerate `android/` + `ios/` from `app.config.js` |
| `npm run typecheck` | TypeScript                                          |
| `npm run lint`      | ESLint (incl. layer-boundary rules)                 |
| `npm test`          | Jest                                                |
| `npm run doctor`    | expo-doctor                                         |

## Variants

`APP_VARIANT=development | preview | production` — each has its own bundle id (`com.khazana.app[.dev|.preview]`) and app name, so they install side by side. EAS profiles set it automatically.

## CNG

`android/` and `ios/` are generated and git-ignored. Never edit them — change `app.config.js` or add a config plugin in `plugins/`, then `npm run prebuild`.

## Structure

```
src/
  app/            routes (expo-router), thin
  design-system/  tokens, theme, primitives
  components/     feature UI
  services/       crypto, db, repositories, storage, auth, notifications, scanner, backup
  hooks/          React glue over services/stores
  stores/         zustand
  interfaces/     shared types
  validation/     zod schemas
  utils/ constants/ assets/
```
