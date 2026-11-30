import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChipRow } from '@/components/chip-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { addDays, campusDate, campusMinutes, formatTime } from '@/lib/dates';
import { defaultPeriod, dietBadges, HALLS, macroText, portionText, type HallId, type Section } from '@/lib/menu';
import { fetchHallMenu } from '@/lib/menu-api';

type Day = 'today' | 'tomorrow';

/** A loaded menu, tagged with the date+hall it belongs to, so stale results are never shown. */
interface Loaded {
  key: string;
  sections: Section[] | null;
  error: string | null;
  defaultPeriod: string | null;
}

async function loadMenu(key: string, date: string, hall: HallId, isToday: boolean): Promise<Loaded> {
  try {
    const sections = await fetchHallMenu(date, hall);
    return { key, sections, error: null, defaultPeriod: defaultPeriod(sections, isToday ? campusMinutes() : null) };
  } catch (e) {
    return { key, sections: null, error: (e as Error).message, defaultPeriod: null };
  }
}

export default function MenusScreen() {
  const [day, setDay] = useState<Day>('today');
  const [hall, setHall] = useState<HallId>('isr');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [picked, setPicked] = useState<{ key: string; period: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const today = campusDate();
  const date = day === 'today' ? today : addDays(today, 1);
  const key = `${date}|${hall}`;

  useEffect(() => {
    let cancelled = false;
    loadMenu(key, date, hall, day === 'today').then((r) => {
      if (!cancelled) setLoaded(r);
    });
    return () => {
      cancelled = true; // the user switched hall/day before this finished
    };
  }, [key, date, hall, day, attempt]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setLoaded(await loadMenu(key, date, hall, day === 'today'));
    setRefreshing(false);
  }, [key, date, hall, day]);

  // Everything below is derived, not stored.
  const fresh = loaded?.key === key ? loaded : null;
  const sections = fresh?.sections ?? null;
  const error = fresh?.error ?? null;
  const period = picked?.key === key ? picked.period : (fresh?.defaultPeriod ?? null);
  const setPeriod = (p: string) => setPicked({ key, period: p });
  const load = () => setAttempt((n) => n + 1);

  const current = useMemo(() => sections?.find((s) => s.period === period) ?? null, [sections, period]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Menus</ThemedText>
        </View>
        <View style={styles.pickers}>
          <ChipRow<Day>
            options={[
              { value: 'today', label: 'Today' },
              { value: 'tomorrow', label: 'Tomorrow' },
            ]}
            selected={day}
            onSelect={setDay}
          />
          <ChipRow<HallId> options={HALLS.map((h) => ({ value: h.id, label: h.name }))} selected={hall} onSelect={setHall} />
          {sections && sections.length > 0 && (
            <ChipRow options={sections.map((s) => ({ value: s.period, label: s.period }))} selected={period} onSelect={setPeriod} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
          {error ? (
            <Message title="Couldn't load the menu" body={error} action={{ label: 'Try again', onPress: load }} />
          ) : !sections ? (
            <ActivityIndicator style={{ marginTop: Spacing.five }} />
          ) : sections.length === 0 ? (
            <Message
              title="No menu"
              body={`${HALLS.find((h) => h.id === hall)!.fullName} has no menu for ${day}. It may be closed (break or holiday), or the menu isn't published yet.`}
            />
          ) : current ? (
            <SectionView section={current} />
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function SectionView({ section }: { section: Section }) {
  return (
    <View style={{ gap: Spacing.four }}>
      <ThemedText type="small" themeColor="textSecondary">
        {section.isAllDay
          ? 'Available all day while the hall is open'
          : section.hours
            ? `${formatTime(section.hours.start_time)} – ${formatTime(section.hours.end_time)}`
            : 'Hours not listed'}
      </ThemedText>
      {section.stations.map((g) => (
        <View key={g.station} style={{ gap: Spacing.two }}>
          <ThemedText type="smallBold">{g.station}</ThemedText>
          {g.items.map((d, i) => (
            <ThemedView key={`${d.name}-${i}`} type="backgroundElement" style={styles.card}>
              <View style={styles.cardTop}>
                <ThemedText style={{ flex: 1 }}>{d.name}</ThemedText>
                {dietBadges(d.traits).map((b) => (
                  <ThemedView key={b} type="backgroundSelected" style={styles.badge}>
                    <ThemedText type="small">{b}</ThemedText>
                  </ThemedView>
                ))}
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {portionText(d)}
              </ThemedText>
              <ThemedText type="small">{macroText(d)}</ThemedText>
            </ThemedView>
          ))}
        </View>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        Nutrition from UIUC Dining labels. For a severe allergy, always check with dining staff.
      </ThemedText>
    </View>
  );
}

function Message({ title, body, action }: { title: string; body: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.message}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {body}
      </ThemedText>
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button">
          <ThemedText type="linkPrimary">{action.label}</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three },
  pickers: { gap: Spacing.two, paddingVertical: Spacing.three },
  list: { paddingHorizontal: Spacing.four, paddingBottom: BottomTabInset + Spacing.five },
  card: { padding: Spacing.three, borderRadius: 12, gap: Spacing.one },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  badge: { paddingHorizontal: Spacing.two, borderRadius: 6 },
  message: { gap: Spacing.two, marginTop: Spacing.five },
});
