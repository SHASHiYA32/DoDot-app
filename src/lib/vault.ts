import AsyncStorage from '@react-native-async-storage/async-storage';
import { base64 } from '@scure/base';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { createVault, unlockWithPasscode, unlockWithRecovery, wrapWithPasscode, wrapWithRecovery, type VaultRecord } from './crypto';
import { check, supabase } from './supabase';

export const random = (n: number) => Crypto.getRandomBytes(n);

// The vault record only holds locked keys, so a copy on the phone is safe and allows offline unlock.
const vaultKey = (u: string) => `dodot.vault.${u}`;
export async function fetchVault(userId: string): Promise<VaultRecord | null> {
  const { data, error } = await supabase.from('vaults').select('salt,wrapped_key,recovery_key,kdf_n').eq('user_id', userId).maybeSingle();
  if (error) {
    const saved = await AsyncStorage.getItem(vaultKey(userId));
    if (saved) return JSON.parse(saved);
    throw new Error('Connect to the internet to open the diary for the first time.');
  }
  if (data) await AsyncStorage.setItem(vaultKey(userId), JSON.stringify(data));
  else await AsyncStorage.removeItem(vaultKey(userId));
  return data;
}

export async function setupVault(userId: string, passcode: string) {
  const made = await createVault(passcode, userId, random);
  // insert (not upsert): never silently replace an existing diary key
  check(await supabase.from('vaults').insert({ user_id: userId, ...made.record }));
  await AsyncStorage.setItem(vaultKey(userId), JSON.stringify(made.record));
  return made;
}

export async function changePasscode(userId: string, dek: Uint8Array, passcode: string) {
  const next = await wrapWithPasscode(dek, passcode, userId, random);
  check(await supabase.from('vaults').update({ ...next, updated_at: new Date().toISOString() }).eq('user_id', userId));
  await fetchVault(userId); // refresh the offline copy
}

/** Replaces the recovery code; the old one stops working. */
export async function renewRecoveryCode(userId: string, dek: Uint8Array) {
  const { recoveryCode, recovery_key } = wrapWithRecovery(dek, userId, random);
  check(await supabase.from('vaults').update({ recovery_key, updated_at: new Date().toISOString() }).eq('user_id', userId));
  await fetchVault(userId);
  return recoveryCode;
}

// --- wrong-attempt delay (kept on this phone) ---
const attemptsKey = (u: string) => `dodot.tries.${u}`;
async function guarded<T>(userId: string, attempt: () => Promise<T> | T): Promise<T> {
  const saved = JSON.parse((await SecureStore.getItemAsync(attemptsKey(userId))) ?? '{"fails":0,"until":0}');
  const wait = Math.ceil((saved.until - Date.now()) / 1000);
  if (wait > 0) throw new Error(`Too many tries. Wait ${wait}s.`);
  // Count the try before running it, so closing the app cannot skip the count.
  const fails = saved.fails + 1;
  const delay = fails >= 5 ? Math.min(30_000 * 2 ** (fails - 5), 3_600_000) : 0;
  await SecureStore.setItemAsync(attemptsKey(userId), JSON.stringify({ fails, until: Date.now() + delay }));
  let result: T;
  try {
    result = await attempt();
  } catch {
    throw new Error('That is not correct.');
  }
  await SecureStore.deleteItemAsync(attemptsKey(userId));
  return result;
}

export const unlock = (userId: string, v: VaultRecord, passcode: string) =>
  guarded(userId, () => unlockWithPasscode(v, passcode, userId));
export const recover = (userId: string, v: VaultRecord, code: string) =>
  guarded(userId, () => unlockWithRecovery(v, code, userId));

// --- fingerprint: the diary key is stored behind the phone's biometric lock ---
const bioKey = (u: string) => `dodot.bio.${u}`;
const bioFlag = (u: string) => `dodot.bioOn.${u}`;
const bioOptions = { requireAuthentication: true, authenticationPrompt: 'Unlock your diary' };

export const biometricsAvailable = () => SecureStore.canUseBiometricAuthentication();
export const biometricsEnabled = async (u: string) => (await SecureStore.getItemAsync(bioFlag(u))) === '1';

export async function enableBiometrics(userId: string, dek: Uint8Array) {
  await SecureStore.setItemAsync(bioKey(userId), base64.encode(dek), bioOptions);
  await SecureStore.setItemAsync(bioFlag(userId), '1');
}

export async function disableBiometrics(userId: string) {
  await SecureStore.deleteItemAsync(bioKey(userId));
  await SecureStore.deleteItemAsync(bioFlag(userId));
}

export async function unlockWithBiometrics(userId: string): Promise<Uint8Array> {
  const stored = await SecureStore.getItemAsync(bioKey(userId), bioOptions);
  if (!stored) {
    // Android/iOS delete the key when fingerprints are added or removed.
    await disableBiometrics(userId);
    throw new Error('Fingerprints changed. Enter your PIN, then turn fingerprint on again.');
  }
  return base64.decode(stored);
}
