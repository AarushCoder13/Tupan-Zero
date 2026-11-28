# Tupan Zero Android app

This is the Expo Router / React Native client for Tupan Zero. It shares the web backend for Gemini tutor responses and generated/cached lessons.

## Setup

1. From the project root run `npm install`.
2. Copy `.env.example` to `.env` in this folder.
3. Set `EXPO_PUBLIC_API_BASE_URL` to the computer's LAN IP and port 3000 (for example `http://192.168.1.5:3000`). Do not use `localhost` on a physical phone.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` for mobile email/password authentication.
5. Start the web backend first using `npm run dev:web`.
6. In another terminal run `npm run dev:mobile` and scan the QR code using Expo Go.

## Features in this milestone
- Home, AI Tutor, Lessons and Account tabs.
- Classes 8–12 and subject/chapter starter lists.
- Gemini tutor and lesson-generation API calls through the web backend.
- Supabase email/password authentication and persisted sessions.
- Text-to-speech for AI tutor answers.

The mobile app does not contain Gemini or Supabase service-role secrets. Mobile speech recognition, final APK signing/build and release testing are still pending. Use EAS Build to create an installable APK after configuring your Expo account and Android build profile.
