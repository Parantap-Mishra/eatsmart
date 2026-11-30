/**
 * Menu shapes + pure helpers (grouping, labels, default meal). No network and
 * no React Native imports here, so it's all unit-tested (test/menu.test.ts).
 */
import { timeToMinutes } from './dates';

export const HALLS = [
  { id: 'ikenberry', name: 'Ikenberry', fullName: 'Ikenberry Dining Center' },
  { id: 'isr', name: 'ISR', fullName: 'ISR Dining Center' },
  { id: 'par', name: 'PAR', fullName: 'PAR Dining Hall' },
  { id: 'lar', name: 'Lincoln/Allen', fullName: 'Lincoln/Allen Dining Hall' },
] as const;
export type HallId = (typeof HALLS)[number]['id'];

export type NutritionStatus = 'ok' | 'scaled' | 'estimated' | 'suspect';

/** One row of `dishes` (only the columns the app reads). Nutrition is per ONE portion. */
export interface Dish {
  name: string;
  serving_size: string;
  traits: string[];
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  nutrition_status: NutritionStatus;
  portion_label: string | null;
}

/** One row of `menu_items` joined with its dish. */
export interface MenuRow {
  period: string;
  is_all_day: boolean;
  station: string;
  course: string;
  dishes: Dish;
}

export interface MealHours {
  meal: string;
  start_time: string;
  end_time: string;
}

export interface StationGroup {
  station: string;
  items: Dish[];
}

export interface Section {
  period: string; // "Lunch" or an all-day section like "Salad Bar"
  isAllDay: boolean;
  hours: MealHours | null;
  stations: StationGroup[];
}

const MEAL_ORDER = ['Breakfast', 'Lunch', 'Light Lunch', 'Dinner'];

/** Groups a hall's rows into meals (in meal order) then all-day sections, each by station. */
export function groupMenu(rows: MenuRow[], hours: MealHours[]): Section[] {
  const sections = new Map<string, Section>();
  for (const row of rows) {
    let s = sections.get(row.period);
    if (!s) {
      s = { period: row.period, isAllDay: row.is_all_day, hours: hours.find((h) => h.meal === row.period) ?? null, stations: [] };
      sections.set(row.period, s);
    }
    let g = s.stations.find((x) => x.station === row.station);
    if (!g) s.stations.push((g = { station: row.station, items: [] }));
    g.items.push(row.dishes);
  }
  const rank = (s: Section) => {
    if (s.isAllDay) return s.period === 'Condiments' ? 1000 : 100; // condiments last
    const i = MEAL_ORDER.indexOf(s.period);
    return i === -1 ? 50 : i;
  };
  return [...sections.values()].sort((a, b) => rank(a) - rank(b) || a.period.localeCompare(b.period));
}

/** The portion line under a dish name. Estimates are always labeled. */
export function portionText(d: Dish): string {
  switch (d.nutrition_status) {
    case 'estimated':
      return `${d.portion_label ?? 'portion'} · estimated`;
    case 'scaled':
      return d.portion_label ?? d.serving_size;
    case 'suspect':
      return 'Portion unknown';
    default:
      return d.serving_size;
  }
}

const round = (v: number) => Math.round(v);

/** "310 kcal · 30 g protein · 1 g carbs · 21 g fat", or why there are no numbers. */
export function macroText(d: Dish): string {
  if (d.nutrition_status === 'suspect' || d.calories === null) return 'No nutrition data from UIUC';
  const g = (v: number | null, label: string) => (v === null ? null : `${round(v)} g ${label}`);
  return [`${round(d.calories)} kcal`, g(d.protein_g, 'protein'), g(d.carbs_g, 'carbs'), g(d.fat_g, 'fat')]
    .filter(Boolean)
    .join(' · ');
}

export type Macro = 'protein' | 'carbs' | 'fat';

/** The macro pills on a dish card ("30g protein"), or [] when there's no usable data. */
export function macroPills(d: Dish): { macro: Macro; label: string }[] {
  if (d.nutrition_status === 'suspect' || d.calories === null) return [];
  const pills: { macro: Macro; label: string }[] = [];
  const add = (macro: Macro, v: number | null) => {
    if (v !== null) pills.push({ macro, label: `${round(v)}g ${macro}` });
  };
  add('protein', d.protein_g);
  add('carbs', d.carbs_g);
  add('fat', d.fat_g);
  return pills;
}

/** "310 kcal", or null when UIUC has no usable numbers. */
export function caloriesText(d: Dish): string | null {
  return d.nutrition_status === 'suspect' || d.calories === null ? null : `${round(d.calories)} kcal`;
}

const DIET_BADGES =['Vegan', 'Vegetarian', 'Halal', 'Kosher', 'Jain'] as const;

/** Diet tags worth showing as badges. Vegan already implies vegetarian. */
export function dietBadges(traits: string[]): string[] {
  const out = DIET_BADGES.filter((b) => traits.includes(b));
  return out.includes('Vegan') ? out.filter((b) => b !== 'Vegetarian') : [...out];
}

/**
 * Which meal to show first: the one open now, else the next one today,
 * else the last one (e.g. after dinner closes). Tomorrow: the first meal.
 */
export function defaultPeriod(sections: Section[], nowMinutes: number | null): string | null {
  const meals = sections.filter((s) => !s.isAllDay);
  if (!meals.length) return sections[0]?.period ?? null;
  if (nowMinutes === null) return meals[0].period;
  const withHours = meals.filter((m) => m.hours);
  const open = withHours.find((m) => nowMinutes >= timeToMinutes(m.hours!.start_time) && nowMinutes < timeToMinutes(m.hours!.end_time));
  if (open) return open.period;
  const next = withHours.find((m) => nowMinutes < timeToMinutes(m.hours!.start_time));
  return (next ?? meals[meals.length - 1]).period;
}
