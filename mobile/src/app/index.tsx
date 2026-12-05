import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChipRow } from '@/components/chip-row';
import { DishCard } from '@/components/dish-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addDays, campusDate, campusMinutes, formatTime } from '@/lib/dates';
import { defaultPeriod, HALLS, type HallId, type Section } from '@/lib/menu';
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
  const theme = useTheme();
  const hallName = HALLS.find((h) => h.id === hall)!.name;
  const when = !current
    ? null
    : current.isAllDay
      ? 'available all day'
      : current.hours
        ? `${formatTime(current.hours.start_time)} – ${formatTime(current.hours.end_time)}`
        : null;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Menus</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {[hallName, current?.period, when].filter(Boolean).join(' · ')}
          </ThemedText>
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} tintColor={theme.primary} />}>
          {error ? (
            <Message title="Couldn't load the menu" body={error} action={{ label: 'Try again', onPress: load }} />
          ) : !sections ? (
            <ActivityIndicator color={theme.primary} style={{ marginTop: Spacing.five }} />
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
      {section.stations.map((g) => (
        <View key={g.station} style={{ gap: Spacing.two }}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.station}>
            {g.station}
          </ThemedText>
          {g.items.map((d, i) => (
            <DishCard key={`${d.name}-${i}`} dish={d} />
          ))}
        </View>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        Nutrition, meat and allergen info comes from UIUC Dining labels. For strict dietary, religious or allergy needs,
        check with dining staff.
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
          <ThemedText type="smallBold" themeColor="primary">{action.label}</ThemedText>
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
  station: { textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
  message: { gap: Spacing.two, marginTop: Spacing.five },
});
