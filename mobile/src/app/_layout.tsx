import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { Onboarding } from '@/components/onboarding';
import { Colors } from '@/constants/theme';
import { ProfileProvider, useProfile } from '@/hooks/profile-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Loads the saved profile first: no profile (or "Edit profile") shows onboarding, otherwise the tabs. */
export default function RootLayout() {
  return (
    <ProfileProvider>
      <Root />
    </ProfileProvider>
  );
}

function Root() {
  const scheme = useColorScheme(); // profile's Light/Dark/System choice
  const { status, editing } = useProfile();
  const c = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.cardBorder },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {status === 'loading' ? (
        <View style={{ flex: 1, backgroundColor: c.background }} />
      ) : status === 'none' || editing ? (
        <Onboarding />
      ) : (
        <AppTabs />
      )}
    </ThemeProvider>
  );
}
