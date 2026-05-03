# Matka Player Android App

This app is a customer-facing Android client connected to the backend APIs.

## Built APKs

- Debug APK: `MatkaPlayer-debug.apk`
- Signed release APK: `MatkaPlayer-release-signed.apk`

Build outputs are also inside:

- `app/build/outputs/apk/debug/`
- `app/build/outputs/apk/release/`

## What This App Supports

- User register/login
- Wallet summary
- List games
- Place bet
- Deposit request
- Withdraw request
- View own bet list

## Important Configuration

Base API URL is defined in:

- `app/build.gradle.kts` as `BuildConfig.API_BASE_URL`

Default value is:

- `http://10.0.2.2:5000/api/v1/` (Android emulator -> local machine backend)

Before real customer rollout, change to your live HTTPS backend URL.

## Signing

Current signed APK uses:

- `release-keystore.jks` (local sample keystore)

For production brand/client, replace with your own permanent keystore.
