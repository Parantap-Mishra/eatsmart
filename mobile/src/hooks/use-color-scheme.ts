import { useColorScheme as useSystemColorScheme } from 'react-native';

import { useOptionalProfile } from '@/hooks/profile-context';

/** 'light' | 'dark': the profile's Appearance choice, or the phone's setting when it's "System". */
export function useColorScheme(): 'light' | 'dark' {
  const system = useSystemColorScheme();
  const appearance = useOptionalProfile()?.profile?.appearance ?? 'system';
  if (appearance !== 'system') return appearance;
  return system === 'dark' ? 'dark' : 'light';
}
