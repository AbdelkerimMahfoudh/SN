# SN — prototype (correction de SVT, Bac mauritanien)

Expo SDK 58 · React Native 0.88 · expo-router · TypeScript · zustand (same stack as Dukan ERP).

## Setup
    npm install --legacy-peer-deps
    npx expo run:ios          # dev build on simulator/device (document scanner needs a native build, not Expo Go)
    npm run typecheck && npm test
    eas build -p ios --profile production && eas submit -p ios   # TestFlight

## AI service
UI → `lib/correction/index.ts` (`correctionService`) → currently `mockCorrectionService`.
Later: `createHttpCorrectionService(EXPO_PUBLIC_SN_API_URL)` calling OUR backend, which holds provider keys.
Never put a provider API key in the app.
