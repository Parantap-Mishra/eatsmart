import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MacroTiles } from '@/components/onboarding';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, Card, Chips, Label } from '@/components/ui';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/profile-context';
import { ACTIVITY, cmToFtIn, kgToLb, type Appearance, type Profile, type Units } from '@/lib/profile';
import { computeTargets, goalSummary } from '@/lib/targets';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function bodyText(p: Profile): string {
  if (p.units === 'imperial') {
    const { ft, inches } = cmToFtIn(p.heightCm);
    return `${p.ageYears} y · ${ft}′${inches}″ · ${Math.round(kgToLb(p.weightKg))} lb`;
  }
  return `${p.ageYears} y · ${Math.round(p.heightCm)} cm · ${Math.round(p.weightKg * 10) / 10} kg`;
}

function foodText(p: Profile): string {
  const parts = [
    p.diet !== 'none' ? cap(p.diet) : null,
    p.halal ? 'Halal' : null,
    p.kosher ? 'Kosher' : null,
    p.avoidMeats.length ? `No ${p.avoidMeats.join(', ')}` : null,
    p.allergies.length ? `Allergies: ${p.allergies.join(', ')}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'No restrictions';
}

export default function ProfileScreen() {
  const { profile, update, startEditing, reset } = useProfile();
  if (!profile) return null;
  const t = computeTargets(profile);

  const confirmReset = () =>
    Alert.alert('Start over?', 'This deletes your profile from this phone and runs the setup again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start over', style: 'destructive', onPress: () => reset() },
    ]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.body}>
          <ThemedText type="subtitle">Profile</ThemedText>

          <Card>
            <ThemedText type="small" themeColor="textSecondary">
              {goalSummary(profile, t)}
            </ThemedText>
            <ThemedText style={styles.big}>{t.calories.toLocaleString('en-US')} kcal</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              a day · maintenance {t.maintenance.toLocaleString('en-US')}
              {t.maintenanceIsOverride ? ' (your number)' : ''}
            </ThemedText>
            <MacroTiles proteinG={t.proteinG} carbsG={t.carbsG} fatG={t.fatG} />
          </Card>

          <Card>
            <Row label="You" value={`${cap(profile.sex)} · ${bodyText(profile)}${profile.bodyFatPct !== null ? ` · ${profile.bodyFatPct}% body fat` : ''}`} />
            <Row label="Activity" value={ACTIVITY[profile.activity].label} />
            <Row label="Meals at a hall" value={profile.mealsAtHall.map(cap).join(', ')} />
            <Row label="Food" value={foodText(profile)} />
            <Button label="Edit profile" variant="secondary" onPress={startEditing} />
          </Card>

          <View>
            <Label>Appearance</Label>
            <Chips<Appearance>
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              selected={[profile.appearance]}
              onToggle={(v) => update({ appearance: v })}
            />
          </View>
          <View>
            <Label>Units</Label>
            <Chips<Units>
              options={[
                { value: 'imperial', label: 'lb · ft' },
                { value: 'metric', label: 'kg · cm' },
              ]}
              selected={[profile.units]}
              onToggle={(v) => update({ units: v })}
            />
          </View>

          <ThemedText type="small" themeColor="textSecondary">
            Your profile is stored only on this phone. Targets are estimates; for medical or eating-disorder concerns, talk to a
            professional.
          </ThemedText>
          <Button label="Start over" variant="ghost" onPress={confirmReset} />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.rowItem}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="small">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { padding: Spacing.four, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.five },
  big: { fontSize: 32, lineHeight: 40, fontWeight: '600' },
  rowItem: { gap: 2 },
});
