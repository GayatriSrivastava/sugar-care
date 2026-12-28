# SugarCare Mobile Application

**Live Web Demo:** https://sugar-care-tau.vercel.app/

A family-connected healthcare and daily-routine mobile application built with **React Native, Expo, Expo Router, TypeScript, and Supabase**.

## Architecture

- **Branch**: `feat/expo-mobile-app` (migrated from the initial Vite web prototype to a genuine Expo + React Native mobile application).
- **Two Separate Experiences**:
  - **Patient App (`src/app/(patient)/`)**: Large typography, 48px+ touch targets, Home, My Health (Glucose, BP, Weekly/Monthly Charts, Retrospective Readings), My Routine (Meals with "I ate" actual-vs-planned logging, Medicines), Calendar, Family Connections & Permissions, Messages, Profile.
  - **Family App (`src/app/(family)/`)**: Overview with Patient Switcher, Patients (search by SugarCare ID or username), Health Reports, Activity Feed (reactions & comments), Messages, Groups, Profile.
- **Backend (`supabase/migrations/002_sugarcare_complete_schema.sql`)**: Full PostgreSQL schema with UUID primary keys, foreign keys, indexes, and strict Row Level Security (RLS) on all tables.

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Configure Environment Variables**:
   Copy `.env.example` to `.env.local` and set:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
3. **Run Supabase Migrations**:
   Apply `supabase/migrations/002_sugarcare_complete_schema.sql` in your Supabase SQL Editor or via Supabase CLI (`supabase db push`).
4. **Start Expo**:
   ```bash
   npx expo start
   ```
   Press `a` for Android emulator or scan the QR code with Expo Go.
5. **Typecheck**:
   ```bash
   npm run typecheck
   ```

## Android Production Build

```bash
npx eas build --platform android
```
