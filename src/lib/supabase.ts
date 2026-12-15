import 'react-native-url-polyfill/auto';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const isConfigured = Boolean(url && anonKey);

// The login session is kept in the Android Keystore / iOS Keychain, split into small pieces.
const SIZE = 1800;
const secureStorage = {
  async getItem(key: string) {
    const n = Number(await SecureStore.getItemAsync(`${key}.n`));
    if (!n) return null;
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)));
    return parts.some((p) => p === null) ? null : parts.join('');
  },
  async setItem(key: string, value: string) {
    await secureStorage.removeItem(key);
    const n = Math.ceil(value.length / SIZE);
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * SIZE, (i + 1) * SIZE));
    await SecureStore.setItemAsync(`${key}.n`, String(n));
  },
  async removeItem(key: string) {
    const n = Number(await SecureStore.getItemAsync(`${key}.n`));
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.n`);
  },
};

// A request that hangs on a bad connection must not block syncing for ever.
const timedFetch: typeof fetch = (input, init) => {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 60_000);
  return fetch(input, { ...init, signal: init?.signal ?? stop.signal }).finally(() => clearTimeout(timer));
};

/** The saved login, so the app still opens without internet. */
export async function storedSession(): Promise<Session | null> {
  if (!url) return null;
  try {
    const raw = await secureStorage.getItem(`sb-${new URL(url).hostname.split('.')[0]}-auth-token`);
    const session = raw ? JSON.parse(raw) : null;
    return session?.user?.id ? session : null;
  } catch {
    return null;
  }
}

export const supabase: SupabaseClient = createClient(url || 'http://localhost', anonKey || 'missing', {
  global: { fetch: timedFetch },
  auth: { storage: secureStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

/** Throws Supabase errors so screens can show them. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
