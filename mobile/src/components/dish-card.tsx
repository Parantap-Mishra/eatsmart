import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dietBadges, macroPills, meatLabel, servingLine, type Dish, type Macro } from '@/lib/menu';

const PILL_COLORS: Record<Macro, { bg: ThemeColor; text: ThemeColor }> = {
  protein: { bg: 'proteinBg', text: 'proteinText' },
  carbs: { bg: 'carbsBg', text: 'carbsText' },
  fat: { bg: 'fatBg', text: 'fatText' },
};

/**
 * One dish:
 *   Name ........................ [Halal] Beef · Pork   (diet tags + muted meat label)
 *   Each (113g) · 310 kcal        (estimates: "≈ 1 slice (1/8 pizza) · estimated · 371 kcal")
 *   (30g protein) (1g carbs) (21g fat)
 */
export function DishCard({ dish }: { dish: Dish }) {
  const theme = useTheme();
  const pills = macroPills(dish);
  const badges = dietBadges(dish.traits);
  const estimated = dish.nutrition_status === 'estimated';
  const meat = meatLabel(dish);

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <View style={styles.top}>
        <ThemedText type="smallBold" style={styles.name}>
          {dish.name}
        </ThemedText>
        {(badges.length > 0 || meat) && (
          <View style={styles.badges}>
            {badges.map((b) => (
              <View key={b} style={[styles.badge, { backgroundColor: theme.dietBg }]}>
                <ThemedText type="small" themeColor="dietText" style={styles.badgeText}>
                  {b}
                </ThemedText>
              </View>
            ))}
            {meat && (
              <ThemedText type="small" themeColor="textSecondary" style={styles.meat}>
                {meat}
              </ThemedText>
            )}
          </View>
        )}
      </View>

      <ThemedText type="small" themeColor="textSecondary" style={estimated && styles.estimate}>
        {servingLine(dish)}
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
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  name: { flex: 1, fontSize: 16, lineHeight: 22 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 6, maxWidth: '45%' },
  badge: { borderRadius: Radius.badge, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 11, lineHeight: 14 },
  meat: { fontSize: 12, lineHeight: 18 },
  estimate: { fontStyle: 'italic' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.one },
  pill: { borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { fontSize: 12, lineHeight: 16 },
});
