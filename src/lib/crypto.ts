// Pure encryption helpers (no React Native imports, so they can be tested in Node).
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { base64 } from '@scure/base';

export type Random = (n: number) => Uint8Array;
export const KDF_N = 2 ** 14;
const NONCE = 24;

/** XChaCha20-Poly1305. Output = nonce || ciphertext+tag. `aad` ties data to its owner/record. */
export function seal(key: Uint8Array, data: Uint8Array, aad: string, random: Random): Uint8Array {
  const nonce = random(NONCE);
  const box = xchacha20poly1305(key, nonce, utf8ToBytes(aad)).encrypt(data);
  const out = new Uint8Array(NONCE + box.length);
  out.set(nonce);
  out.set(box, NONCE);
  return out;
}

/** Throws if the key is wrong or the data was changed. */
export function open(key: Uint8Array, packed: Uint8Array, aad: string): Uint8Array {
  return xchacha20poly1305(key, packed.subarray(0, NONCE), utf8ToBytes(aad)).decrypt(packed.subarray(NONCE));
}

export const sealJson = (key: Uint8Array, value: unknown, aad: string, random: Random) =>
  base64.encode(seal(key, utf8ToBytes(JSON.stringify(value)), aad, random));

export const openJson = <T>(key: Uint8Array, packed: string, aad: string): T =>
  JSON.parse(new TextDecoder().decode(open(key, base64.decode(packed), aad))) as T;

const passKey = (secret: string, salt: Uint8Array, n: number) =>
  scryptAsync(utf8ToBytes(secret.normalize('NFKC')), salt, { N: n, r: 8, p: 1, dkLen: 32 });

// The recovery code is random (about 118 bits), so a fast hash is enough for it.
const recoveryWrapKey = (code: string) => sha256(utf8ToBytes(normalizeRecovery(code)));

export const normalizeRecovery = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function newRecoveryCode(random: Random): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols, no look-alikes
  const chars = Array.from(random(24), (b) => alphabet[b % 32]).join('');
  return chars.match(/.{4}/g)!.join('-');
}

export type VaultRecord = { salt: string; wrapped_key: string; recovery_key: string; kdf_n: number };

export async function wrapWithPasscode(dek: Uint8Array, passcode: string, userId: string, random: Random) {
  const salt = random(16);
  const key = await passKey(passcode, salt, KDF_N);
  return {
    salt: base64.encode(salt),
    wrapped_key: base64.encode(seal(key, dek, `vault:${userId}`, random)),
    kdf_n: KDF_N,
  };
}

export function wrapWithRecovery(dek: Uint8Array, userId: string, random: Random) {
  const recoveryCode = newRecoveryCode(random);
  const recovery_key = base64.encode(seal(recoveryWrapKey(recoveryCode), dek, `recovery:${userId}`, random));
  return { recoveryCode, recovery_key };
}

export async function createVault(passcode: string, userId: string, random: Random) {
  const dek = random(32);
  const { recoveryCode, recovery_key } = wrapWithRecovery(dek, userId, random);
  const record: VaultRecord = {
    ...(await wrapWithPasscode(dek, passcode, userId, random)),
    recovery_key,
  };
  return { dek, recoveryCode, record };
}

export async function unlockWithPasscode(v: VaultRecord, passcode: string, userId: string) {
  const key = await passKey(passcode, base64.decode(v.salt), v.kdf_n);
  return open(key, base64.decode(v.wrapped_key), `vault:${userId}`);
}

export function unlockWithRecovery(v: VaultRecord, code: string, userId: string) {
  return open(recoveryWrapKey(code), base64.decode(v.recovery_key), `recovery:${userId}`);
}

/** Returns a message if the passcode is too weak, otherwise null. */
export function passcodeProblem(p: string): string | null {
  if (/^\d+$/.test(p)) {
    if (p.length < 6) return 'Use at least 6 digits.';
    if (/^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p))
      return 'That PIN is too easy to guess.';
    return null;
  }
  return p.length < 8 ? 'A password needs at least 8 characters.' : null;
}
