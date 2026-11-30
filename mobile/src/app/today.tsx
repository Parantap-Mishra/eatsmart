import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Placeholder until the recommender (PLAN.md, Next). */
export default function TodayScreen() {
  const theme = useTheme();
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ThemedText type="subtitle">Today</ThemedText>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <ThemedText type="smallBold">Your daily plan is coming</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Set up your profile and this tab will tell you which hall to go to and what to eat to hit your targets.
          </ThemedText>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1, padding: Spacing.four, gap: Spacing.three },
  card: { borderRadius: Radius.card, borderWidth: StyleSheet.hairlineWidth * 2, padding: Spacing.three, gap: Spacing.one },
});
