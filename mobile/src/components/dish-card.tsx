import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { caloriesText, dietBadges, macroPills, portionText, type Dish, type Macro } from '@/lib/menu';

const PILL_COLORS: Record<Macro, { bg: ThemeColor; text: ThemeColor }> = {
  protein: { bg: 'proteinBg', text: 'proteinText' },
  carbs: { bg: 'carbsBg', text: 'carbsText' },
  fat: { bg: 'fatBg', text: 'fatText' },
};

/** One dish: name + calories, portion (estimates labeled), macro pills, diet tags. */
export function DishCard({ dish }: { dish: Dish }) {
  const theme = useTheme();
  const kcal = caloriesText(dish);
  const pills = macroPills(dish);
  const badges = dietBadges(dish.traits);
  const estimated = dish.nutrition_status === 'estimated';

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <View style={styles.top}>
        <ThemedText type="smallBold" style={styles.name}>
          {dish.name}
        </ThemedText>
        {kcal && (
          <ThemedText type="small" themeColor="textSecondary">
            {kcal}
          </ThemedText>
        )}
      </View>

      <ThemedText type="small" themeColor="textSecondary" style={estimated && styles.estimate}>
        {portionText(dish)}
      </ThemedText>

      {pills.length > 0 ? (
        <View style={styles.pills}>
          {pills.map((p) => (
            <View key={p.macro} style={[styles.pill, { backgroundColor: theme[PILL_COLORS[p.macro].bg] }]}>
              <ThemedText type="small" themeColor={PILL_COLORS[p.macro].text} style={styles.pillText}>
                {p.label}
              </ThemedText>
            </View>
          ))}
          {badges.map((b) => (
            <View key={b} style={[styles.pill, { backgroundColor: theme.dietBg }]}>
              <ThemedText type="small" themeColor="dietText" style={styles.pillText}>
                {b}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          No nutrition data from UIUC
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.card, borderWidth: StyleSheet.hairlineWidth * 2, padding: Spacing.three, gap: Spacing.one },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  name: { flex: 1, fontSize: 16 },
  estimate: { fontStyle: 'italic' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.one },
  pill: { borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { fontSize: 12, lineHeight: 16 },
});
