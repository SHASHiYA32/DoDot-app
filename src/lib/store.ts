// Offline first: every change is saved on the phone, then sent to Supabase in order.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as Network from 'expo-network';
import { AppState } from 'react-native';
import { supabase } from './supabase';
import { applyChanges, isPermanent, type Change, type Op, type Table } from './sync-core';

export type SyncStatus = { pending: number; online: boolean; error: string; dropped: number };
let status: SyncStatus = { pending: 0, online: true, error: '', dropped: 0 };
const listeners = new Set<() => void>();
export const getStatus = () => status;
export const subscribeStatus = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const setStatus = (next: Partial<SyncStatus>) => { status = { ...status, ...next }; listeners.forEach((l) => l()); };

const lock = () => {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const run = tail.then(work, work);
    tail = run.catch(() => {});
    return run;
  };
};
const disk = lock(); // short: reading and writing AsyncStorage
const net = lock(); // long: talking to the server

let user = '';
const qKey = () => `dodot.queue.${user}`;
const cKey = (t: string) => `dodot.cache.${user}.${t}`;
const read = async <T>(key: string, fallback: T): Promise<T> => {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : fallback;
};
const write = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

// --- encrypted photo files (upload queue and offline viewing) ---
const photoDir = () => new Directory(Paths.document, 'photos', user);
export const photoFile = (path: string) => new File(photoDir(), path.split('/').pop()!);
export async function savePhotoFile(path: string, box: Uint8Array) {
  photoDir().create({ intermediates: true, idempotent: true });
  await photoFile(path).write(box);
}

export const readCache = <T>(table: Table) => read<T[]>(cKey(table), []);

/** Save changes on the phone at once, then try to send them. */
export async function commit(changes: Change[]) {
  if (!changes.length) return;
  await disk(async () => {
    const queue = await read<Op[]>(qKey(), []);
    let seq = queue.length ? queue[queue.length - 1].seq : 0;
    queue.push(...changes.map((c) => ({ ...c, seq: ++seq })));
    await write(qKey(), queue);
    for (const table of ['todos', 'routines', 'diary_entries', 'moods'] as const) {
      if (changes.some((c) => 'table' in c && c.table === table)) {
        await write(cKey(table), applyChanges(await read(cKey(table), []), changes, table));
      }
    }
    setStatus({ pending: queue.length });
  });
  flush();
}

async function send(op: Op): Promise<{ code?: string; message: string } | null> {
  if (op.kind === 'upsert') return (await supabase.from(op.table).upsert(op.row, { ignoreDuplicates: op.ifAbsent })).error;
  if (op.kind === 'delete') return (await supabase.from(op.table).delete().eq('id', op.id)).error;
  if (op.kind === 'photo_remove') return (await supabase.storage.from('diary').remove(op.paths)).error;
  const file = photoFile(op.path);
  if (!file.exists) return null; // removed again before it was ever sent
  const bytes = await file.bytes();
  return (await supabase.storage.from('diary').upload(op.path, bytes.slice().buffer as ArrayBuffer,
    { contentType: 'application/octet-stream', upsert: true })).error;
}

async function drain() {
  const owner = user;
  while (owner && owner === user) {
    const [op] = await read<Op[]>(qKey(), []);
    if (!op) return setStatus({ pending: 0, error: '' });
    let error: { code?: string; message: string } | null;
    try {
      // Never send one account's changes with another account's login.
      const { data } = await supabase.auth.getSession();
      error = data.session?.user.id === owner ? await send(op) : { message: 'Waiting for sign in' };
    } catch (e) {
      error = { message: (e as Error).message };
    }
    if (owner !== user) return;
    if (error && !isPermanent(error.code)) return setStatus({ error: error.message });
    await disk(async () => {
      const queue = (await read<Op[]>(qKey(), [])).filter((o) => o.seq !== op.seq);
      await write(qKey(), queue);
      setStatus({ pending: queue.length, dropped: status.dropped + (error ? 1 : 0) });
    });
  }
}
export const flush = () => net(drain).catch((e) => setStatus({ error: (e as Error).message }));

/** Send what is waiting, then get the newest list. Falls back to the phone's copy when offline. */
export function refresh<T extends { id: string }>(table: Table, fetchRows: () => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  return net(async () => {
    try {
      await drain();
      // Without a login the server answers with an empty list, which must not replace the phone's copy.
      const signedIn = (await supabase.auth.getSession()).data.session?.user.id === user;
      const { data, error } = signedIn ? await fetchRows() : { data: null, error: null };
      if (!error && data) {
        await disk(async () => write(cKey(table), applyChanges(data, await read<Op[]>(qKey(), []), table)));
      }
    } catch { /* offline: keep the phone's copy */ }
    return readCache<T>(table);
  });
}

/** Call after login. Returns a function that stops syncing. */
export function startSync(userId: string) {
  user = userId;
  setStatus({ pending: 0, error: '', dropped: 0 });
  read<Op[]>(qKey(), []).then((q) => { setStatus({ pending: q.length }); flush(); });
  const seen = (s: Network.NetworkState) => {
    const online = s.isConnected !== false && s.isInternetReachable !== false;
    setStatus({ online });
    if (online) flush();
  };
  Network.getNetworkStateAsync().then(seen).catch(() => {});
  const network = Network.addNetworkStateListener(seen);
  const app = AppState.addEventListener('change', (s) => { if (s === 'active') flush(); });
  const timer = setInterval(() => { if (status.pending) flush(); }, 30_000);
  return () => { network.remove(); app.remove(); clearInterval(timer); };
}

export async function discardTable(table: Table) {
  await disk(async () => {
    const queue = (await read<Op[]>(qKey(), [])).filter((o) => ('table' in o ? o.table !== table : table !== 'diary_entries'));
    await write(qKey(), queue);
    await AsyncStorage.removeItem(cKey(table));
    setStatus({ pending: queue.length });
  });
  if (table === 'diary_entries' && photoDir().exists) photoDir().delete();
}

/** Removes everything this account kept on the phone (sign out, delete account). */
export async function wipeLocal() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.includes(user));
  await AsyncStorage.multiRemove(keys);
  if (photoDir().exists) photoDir().delete();
  setStatus({ pending: 0, error: '' });
}
