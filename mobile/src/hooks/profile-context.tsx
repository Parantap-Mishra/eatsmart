/**
 * App-wide profile state (React context). Loaded once from the phone, shared
 * with every screen. Screens call useProfile() instead of reading storage.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Profile } from '@/lib/profile';
import { clearProfile, loadProfile, saveProfile } from '@/lib/profile-store';

type Status = 'loading' | 'none' | 'ready';

interface ProfileState {
  status: Status;
  profile: Profile | null;
  /** True while the onboarding screens are open to edit an existing profile. */
  editing: boolean;
  save: (p: Profile) => Promise<void>;
  /** Small instant changes from the Profile tab (appearance, units). */
  update: (changes: Partial<Profile>) => Promise<void>;
  startEditing: () => void;
  cancelEditing: () => void;
  reset: () => Promise<void>;
}

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadProfile()
      .catch(() => null)
      .then((p) => {
        if (cancelled) return;
        setProfile(p);
        setStatus(p ? 'ready' : 'none');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(async (p: Profile) => {
    await saveProfile(p);
    setProfile(p);
    setStatus('ready');
    setEditing(false);
  }, []);

  const update = useCallback(
    async (changes: Partial<Profile>) => {
      if (!profile) return;
      const next = { ...profile, ...changes };
      setProfile(next);
      await saveProfile(next);
    },
    [profile],
  );

  const reset = useCallback(async () => {
    await clearProfile();
    setProfile(null);
    setStatus('none');
    setEditing(false);
  }, []);

  const value = useMemo<ProfileState>(
    () => ({
      status,
      profile,
      editing,
      save,
      update,
      startEditing: () => setEditing(true),
      cancelEditing: () => setEditing(false),
      reset,
    }),
    [status, profile, editing, save, update, reset],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileState {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside <ProfileProvider>');
  return ctx;
}

/** Like useProfile, but returns null outside the provider (for theme hooks). */
export function useOptionalProfile(): ProfileState | null {
  return useContext(ProfileContext);
}
