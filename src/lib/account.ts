import * as SecureStore from 'expo-secure-store';
import { removePhotos } from './diary';
import { cancelReminders } from './notify';
import { wipeLocal } from './store';
import { check, supabase } from './supabase';
import { disableBiometrics } from './vault';

/** Deletes photos, then the login itself (database rows cascade). Cannot be undone. */
export async function deleteAccount(userId: string, email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  await removePhotos(userId);
  check(await supabase.rpc('delete_account'));
  await disableBiometrics(userId);
  await SecureStore.deleteItemAsync(`dodot.tries.${userId}`);
  await cancelReminders();
  await wipeLocal();
  await supabase.auth.signOut({ scope: 'local' });
}
