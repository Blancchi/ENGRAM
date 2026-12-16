/**
 * ENGRAM API service: import everything from '@/services/api'.
 *
 * On first import the backend URL is initialised from (in order):
 *   1. EXPO_PUBLIC_API_URL (a URL is not a secret; NEVER put the dev key in EXPO_PUBLIC_*),
 *   2. the Expo dev server's LAN host with port 8000 (works for a phone on the same Wi-Fi),
 *   3. empty (requests then fail with a 'config' ApiError).
 * It can be changed at runtime with setBaseUrl() (memory only).
 */

import Constants from 'expo-constants';

import { getApiSettings, isValidBaseUrl, setBaseUrl } from './settings';

export const BACKEND_PORT = 8000;

export function guessDefaultBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv && isValidBaseUrl(fromEnv)) return fromEnv;
  // e.g. "192.168.1.20:8081" when Expo Go is connected over LAN.
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')[0];
  if (host && !host.includes('exp.direct') && !host.includes('ngrok')) return `http://${host}:${BACKEND_PORT}`;
  return '';
}

if (!getApiSettings().baseUrl) setBaseUrl(guessDefaultBaseUrl());

export * from './assistant';
export * from './client';
export * from './diary';
export * from './settings';
