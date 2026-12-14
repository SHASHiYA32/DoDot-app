import { base64 } from '@scure/base';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { open, openJson, seal, sealJson } from './crypto';
import { check, supabase } from './supabase';
import { random } from './vault';

export type EntryData = { title: string; body: string; mood: string; images: string[] };
export type Entry = EntryData & { id: string; date: string };

const aad = (userId: string, id: string) => `entry:${userId}:${id}`;

export async function listEntries(userId: string, key: Uint8Array): Promise<Entry[]> {
  const rows = check(await supabase.from('diary_entries').select('id,entry_date,payload')
    .order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(200)) ?? [];
  return rows.flatMap((r) => {
    try {
      return [{ id: r.id, date: r.entry_date, ...openJson<EntryData>(key, r.payload, aad(userId, r.id)) }];
    } catch {
      return []; // unreadable or tampered row: skip it instead of breaking the list
    }
  });
}

export function wipe(uri: string) {
  try { new File(uri).delete(); } catch { /* already gone */ }
}

/** Shrinks the photo, encrypts it on the phone, then uploads only the encrypted bytes. */
async function uploadPhoto(userId: string, key: Uint8Array, uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
  const jpg = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  const path = `${userId}/${Crypto.randomUUID()}.bin`;
  let box: Uint8Array;
  try {
    box = seal(key, await new File(jpg.uri).bytes(), path, random);
  } finally {
    wipe(jpg.uri); // do not leave a readable copy in the cache
  }
  check(await supabase.storage.from('diary').upload(path, box.slice().buffer as ArrayBuffer, { contentType: 'application/octet-stream' }));
  return path;
}

export async function loadPhoto(key: Uint8Array, path: string): Promise<string> {
  const signed = check(await supabase.storage.from('diary').createSignedUrl(path, 60))!;
  const res = await fetch(signed.signedUrl);
  if (!res.ok) throw new Error('Photo download failed');
  const bytes = open(key, new Uint8Array(await res.arrayBuffer()), path);
  return `data:image/jpeg;base64,${base64.encode(bytes)}`; // stays in memory only
}

// The phone's local date (the database clock is UTC).
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export async function saveEntry(
  userId: string, key: Uint8Array, entry: Entry | null,
  data: Omit<EntryData, 'images'>, keep: string[], newUris: string[],
) {
  const id = entry?.id ?? Crypto.randomUUID();
  const uploaded: string[] = [];
  try {
    for (const uri of newUris) uploaded.push(await uploadPhoto(userId, key, uri));
    const payload = sealJson(key, { ...data, images: [...keep, ...uploaded] }, aad(userId, id), random);
    check(entry
      ? await supabase.from('diary_entries').update({ payload }).eq('id', id)
      : await supabase.from('diary_entries').insert({ id, payload, entry_date: today() }));
  } catch (e) {
    if (uploaded.length) await supabase.storage.from('diary').remove(uploaded);
    throw e;
  }
  const removed = entry?.images.filter((p) => !keep.includes(p)) ?? [];
  if (removed.length) await supabase.storage.from('diary').remove(removed);
}

export async function deleteEntry(entry: Entry) {
  check(await supabase.from('diary_entries').delete().eq('id', entry.id));
  if (entry.images.length) await supabase.storage.from('diary').remove(entry.images);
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

/** Used when both the PIN and the recovery code are lost. Nothing can be decrypted after that. */
export async function eraseDiary(userId: string) {
  await removePhotos(userId);
  check(await supabase.from('diary_entries').delete().eq('user_id', userId));
  check(await supabase.from('vaults').delete().eq('user_id', userId));
}
