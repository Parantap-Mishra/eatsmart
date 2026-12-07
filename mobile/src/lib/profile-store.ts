/** Saves the profile on the phone (expo-sqlite's key-value store). No sign-in, no network. */
import Storage from 'expo-sqlite/kv-store';

import { normalizeProfile, type Profile } from './profile';

const KEY = 'profile.v1';

export async function loadProfile(): Promise<Profile | null> {
  const raw = await Storage.getItem(KEY);
  if (!raw) return null;
  try {
    return normalizeProfile(JSON.parse(raw));
  } catch {
    return null; // corrupted: treat as no profile, onboarding runs again
  }
}

export async function saveProfile(p: Profile): Promise<void> {
  await Storage.setItem(KEY, JSON.stringify(p));
}

export async function clearProfile(): Promise<void> {
  await Storage.removeItem(KEY);
}
