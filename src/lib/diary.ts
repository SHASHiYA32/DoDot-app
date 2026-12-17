import AsyncStorage from '@react-native-async-storage/async-storage';
import { base64 } from '@scure/base';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { open, openJson, seal, sealJson } from './crypto';
import { dateKey } from './routine';
import * as store from './store';
import { check, supabase } from './supabase';
import type { Change } from './sync-core';
import { random } from './vault';

export type Stroke = { c: string; w: number; d: string };
export type Drawing = { id: string; w: number; h: number; strokes: Stroke[] };
export type Memo = { path: string; secs: number };
export type EntryData = { title: string; body: string; mood: string; images: string[]; tags: string[]; drawings: Drawing[]; memos: Memo[] };
export type Entry = EntryData & { id: string; date: string; created: string };
type EntryRow = { id: string; user_id: string; entry_date: string; payload: string; created_at: string };

const aad = (userId: string, id: string) => `entry:${userId}:${id}`;

function decrypt(userId: string, key: Uint8Array, rows: EntryRow[]): Entry[] {
  return rows
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at))
    .flatMap((r) => {
      try {
        // entries from older versions have no tags, drawings or memos
        const data = openJson<Partial<EntryData>>(key, r.payload, aad(userId, r.id));
        return [{ id: r.id, date: r.entry_date, created: r.created_at, title: '', body: '', mood: '😊', images: [], ...data, tags: data.tags ?? [], drawings: data.drawings ?? [], memos: data.memos ?? [] }];
      } catch {
        return []; // unreadable or tampered row: skip it instead of breaking the list
      }
    });
}

/** The phone's copy (still encrypted on disk), instantly. */
export const cachedEntries = async (userId: string, key: Uint8Array) => decrypt(userId, key, await store.readCache<EntryRow>('diary_entries'));

export async function listEntries(userId: string, key: Uint8Array): Promise<Entry[]> {
  return decrypt(userId, key, await store.refresh<EntryRow>('diary_entries', () =>
    supabase.from('diary_entries').select('id,user_id,entry_date,payload,created_at').order('entry_date', { ascending: false }).limit(500)));
}

export function wipe(uri: string) {
  try { new File(uri).delete(); } catch { /* already gone */ }
}

/** Shrinks and encrypts the photo, and keeps the encrypted file until it is uploaded. */
async function preparePhoto(userId: string, key: Uint8Array, uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
  const jpg = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  const path = `${userId}/${Crypto.randomUUID()}.bin`;
  try {
    await store.savePhotoFile(path, seal(key, await new File(jpg.uri).bytes(), path, random));
  } finally {
    wipe(jpg.uri); // do not leave a readable copy in the cache
  }
  return path;
}

/** Encrypts a recorded file, keeps it until it is uploaded, and removes the readable copy. */
export async function prepareMemo(userId: string, key: Uint8Array, uri: string): Promise<string> {
  const path = `${userId}/${Crypto.randomUUID()}.bin`;
  try {
    await store.savePhotoFile(path, seal(key, await new File(uri).bytes(), path, random));
  } finally {
    wipe(uri);
  }
  return path;
}

/** The decrypted bytes of a photo or memo (downloaded once, then kept encrypted on the phone). */
export async function loadBytes(key: Uint8Array, path: string): Promise<Uint8Array> {
  const file = store.photoFile(path);
  if (!file.exists) {
    const signed = check(await supabase.storage.from('diary').createSignedUrl(path, 60))!;
    const res = await fetch(signed.signedUrl);
    if (!res.ok) throw new Error('Photo download failed');
    await store.savePhotoFile(path, new Uint8Array(await res.arrayBuffer())); // still encrypted
  }
  return open(key, await file.bytes(), path); // readable only in memory
}

export async function loadPhoto(key: Uint8Array, path: string): Promise<string> {
  return `data:image/jpeg;base64,${base64.encode(await loadBytes(key, path))}`;
}

export async function saveEntry(
  userId: string, key: Uint8Array, entry: Entry | null,
  data: Pick<EntryData, 'title' | 'body' | 'mood' | 'tags' | 'drawings'>, keep: string[], newUris: string[],
  memos: { keep: Memo[]; added: { uri: string; secs: number }[] }, date: string,
) {
  const id = entry?.id ?? Crypto.randomUUID();
  const added: string[] = [];
  for (const uri of newUris) added.push(await preparePhoto(userId, key, uri));
  const addedMemos: Memo[] = [];
  for (const m of memos.added) addedMemos.push({ path: await prepareMemo(userId, key, m.uri), secs: m.secs });
  const row: EntryRow = {
    id, user_id: userId, entry_date: entry?.date ?? date, created_at: entry?.created ?? new Date().toISOString(),
    payload: sealJson(key, { ...data, images: [...keep, ...added], memos: [...memos.keep, ...addedMemos] }, aad(userId, id), random),
  };
  const removed = [...(entry?.images.filter((p) => !keep.includes(p)) ?? []), ...(entry?.memos.filter((m) => !memos.keep.some((k) => k.path === m.path)).map((m) => m.path) ?? [])];
  removed.forEach((p) => wipe(store.photoFile(p).uri));
  const changes: Change[] = [...added, ...addedMemos.map((m) => m.path)].map((path) => ({ kind: 'photo_put', path }));
  changes.push({ kind: 'upsert', table: 'diary_entries', row });
  if (removed.length) changes.push({ kind: 'photo_remove', paths: removed });
  await store.commit(changes);
}

export async function deleteEntry(entry: Entry) {
  const files = [...entry.images, ...entry.memos.map((m) => m.path)];
  files.forEach((p) => wipe(store.photoFile(p).uri));
  const changes: Change[] = [{ kind: 'delete', table: 'diary_entries', id: entry.id }];
  if (files.length) changes.push({ kind: 'photo_remove', paths: files });
  await store.commit(changes);
}

export async function removePhotos(userId: string) {
  // Storage lists in pages, so repeat until the folder is empty.
  for (;;) {
    const files = check(await supabase.storage.from('diary').list(userId, { limit: 100 })) ?? [];
    if (!files.length) return;
    const removed = check(await supabase.storage.from('diary').remove(files.map((f) => `${userId}/${f.name}`)));
    if (!removed?.length) throw new Error('Photos could not be deleted.');
  }
}

/** Used when both the PIN and the recovery code are lost. Needs internet. */
export async function eraseDiary(userId: string) {
  await removePhotos(userId);
  check(await supabase.from('diary_entries').delete().eq('user_id', userId));
  check(await supabase.from('vaults').delete().eq('user_id', userId));
  await store.discardTable('diary_entries');
  await AsyncStorage.removeItem(`dodot.vault.${userId}`);
}
