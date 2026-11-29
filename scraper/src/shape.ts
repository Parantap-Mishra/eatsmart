import { normalizeName, type HoursRow } from './parse.js';
import type { AllDaySection, MealPeriod, MenuItem } from './types.js';

const MEAL_ORDER = ['Breakfast', 'Lunch', 'Light Lunch', 'Dinner'];
/** Fallback only: the station NetNutrition puts all-day items under. */
const ALL_DAY_STATION = 'Build Your Own';

export interface SplitResult {
  meals: MealPeriod[];
  allDay: AllDaySection[];
  usedFallback: boolean;
}

/**
 * NetNutrition lists "Salad Bar", "Cereal" etc. as if they were meals.
 * Rule: a menu is a real meal only if UIUC's hours table has hours for it at
 * this hall. Everything else is available all day.
 * If we have no hours at all for this hall (hours page down/changed), fall
 * back to the station name so we don't dump every meal into all-day.
 */
export function splitMeals(menus: Map<string, MenuItem[]>, hallHours: HoursRow[]): SplitResult {
  const usedFallback = hallHours.length === 0;
  const meals: MealPeriod[] = [];
  const allDay: AllDaySection[] = [];

  for (const [name, items] of menus) {
    const hours = hallHours.find((h) => h.meal === name);
    const isMeal = usedFallback ? !items.every((i) => i.station === ALL_DAY_STATION) : Boolean(hours);
    if (isMeal) meals.push({ meal: name, start: hours?.start ?? null, end: hours?.end ?? null, items });
    else allDay.push({ section: name, items });
  }

  meals.sort((a, b) => rank(a.meal) - rank(b.meal));
  return { meals, allDay, usedFallback };
}

/** "2026-11-30" + 1 -> "2026-12-01" (calendar math in UTC, so no DST surprises). */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type HallState = 'open' | 'closed' | 'broken';

/**
 * Tells a closed hall (break, holiday: no hours AND no food) apart from a
 * broken scrape (UIUC says it's open, but we found no food: site changed?).
 */
export function hallState(itemCount: number, hallHours: HoursRow[]): HallState {
  if (itemCount > 0) return 'open';
  return hallHours.length === 0 ? 'closed' : 'broken';
}

/** One dish = one item at one serving size. Used for the nutrition cache and the dishes table. */
export function dishKey(name: string, servingSize: string): string {
  return `${normalizeName(name)}|${servingSize.trim().toLowerCase()}`;
}

function rank(meal: string) {
  const i = MEAL_ORDER.indexOf(meal);
  return i === -1 ? 99 : i;
}
