import { describe, expect, it } from 'vitest';
import { addDays, campusDate, campusMinutes, formatTime, timeToMinutes } from '../src/lib/dates';
import { caloriesText, defaultPeriod, dietBadges, groupMenu, macroPills, macroText, portionText, type Dish, type MenuRow } from '../src/lib/menu';

const dish = (name: string, extra: Partial<Dish> = {}): Dish => ({
  name, serving_size: '1 each', traits: [], calories: 100, protein_g: 10, carbs_g: 5, fat_g: 2,
  nutrition_status: 'ok', portion_label: null, ...extra,
});
const row = (period: string, station: string, d: Dish, isAllDay = false): MenuRow => ({
  period, station, course: 'Entrees', is_all_day: isAllDay, dishes: d,
});
const hours = [
  { meal: 'Breakfast', start_time: '07:00:00', end_time: '10:00:00' },
  { meal: 'Lunch', start_time: '10:30:00', end_time: '14:00:00' },
  { meal: 'Dinner', start_time: '16:30:00', end_time: '20:00:00' },
];

describe('groupMenu', () => {
  const sections = groupMenu(
    [
      row('Condiments', 'Build Your Own', dish('Ketchup'), true),
      row('Dinner', 'Grillworks', dish('Burger')),
      row('Salad Bar', 'Build Your Own', dish('Grilled Chicken'), true),
      row('Lunch', 'Fusion 48', dish('Stir Fry')),
      row('Lunch', 'Grillworks', dish('Fries')),
      row('Lunch', 'Grillworks', dish('Hot Dog')),
      row('Breakfast', 'Grillworks', dish('Eggs')),
    ],
    hours,
  );
  it('orders meals, then all-day sections, with condiments last', () => {
    expect(sections.map((s) => s.period)).toEqual(['Breakfast', 'Lunch', 'Dinner', 'Salad Bar', 'Condiments']);
  });
  it('groups items by station and attaches hours', () => {
    const lunch = sections.find((s) => s.period === 'Lunch')!;
    expect(lunch.hours?.start_time).toBe('10:30:00');
    expect(lunch.stations.map((g) => [g.station, g.items.map((i) => i.name)])).toEqual([
      ['Fusion 48', ['Stir Fry']],
      ['Grillworks', ['Fries', 'Hot Dog']],
    ]);
  });
});

describe('portionText', () => {
  it('shows the label serving for normal dishes', () => {
    expect(portionText(dish('Chicken', { serving_size: 'Piece (122g)' }))).toBe('Piece (122g)');
  });
  it('always marks estimates', () => {
    expect(portionText(dish('Pizza', { nutrition_status: 'estimated', portion_label: '≈ 1 slice (1/8 pizza)' })))
      .toBe('≈ 1 slice (1/8 pizza) · estimated');
  });
  it('shows the exact unit for scaled dishes', () => {
    expect(portionText(dish('Turkey Burgers', { nutrition_status: 'scaled', portion_label: '1 each (4 oz, 113.4 g)' })))
      .toBe('1 each (4 oz, 113.4 g)');
  });
});

describe('macroText', () => {
  it('rounds and joins macros', () => {
    expect(macroText(dish('X', { calories: 310.4, protein_g: 29.6, carbs_g: 1, fat_g: 21 })))
      .toBe('310 kcal · 30 g protein · 1 g carbs · 21 g fat');
  });
  it('explains missing or unusable data instead of showing 0', () => {
    expect(macroText(dish('X', { calories: null }))).toBe('No nutrition data from UIUC');
    expect(macroText(dish('X', { nutrition_status: 'suspect' }))).toBe('No nutrition data from UIUC');
  });
});

describe('macroPills / caloriesText', () => {
  it('builds rounded pills in protein, carbs, fat order', () => {
    expect(macroPills(dish('X', { protein_g: 29.6, carbs_g: 1, fat_g: 21.2 }))).toEqual([
      { macro: 'protein', label: '30g protein' },
      { macro: 'carbs', label: '1g carbs' },
      { macro: 'fat', label: '21g fat' },
    ]);
    expect(caloriesText(dish('X', { calories: 310.4 }))).toBe('310 kcal');
  });
  it('skips missing macros and shows nothing for unusable dishes', () => {
    expect(macroPills(dish('X', { carbs_g: null })).map((p) => p.macro)).toEqual(['protein', 'fat']);
    expect(macroPills(dish('X', { nutrition_status: 'suspect' }))).toEqual([]);
    expect(caloriesText(dish('X', { calories: null }))).toBeNull();
  });
});

describe('dietBadges', () => {
  it('shows diet tags, and Vegan hides the redundant Vegetarian', () => {
    expect(dietBadges(['Corn', 'Vegan', 'Vegetarian', 'Kosher'])).toEqual(['Vegan', 'Kosher']);
    expect(dietBadges(['Halal', 'Sulfites'])).toEqual(['Halal']);
  });
});

describe('defaultPeriod', () => {
  const sections = groupMenu(
    [row('Breakfast', 'A', dish('a')), row('Lunch', 'A', dish('b')), row('Dinner', 'A', dish('c')), row('Salad Bar', 'B', dish('d'), true)],
    hours,
  );
  it('picks the meal that is open now', () => expect(defaultPeriod(sections, timeToMinutes('12:00'))).toBe('Lunch'));
  it('picks the next meal between meals', () => expect(defaultPeriod(sections, timeToMinutes('15:00'))).toBe('Dinner'));
  it('picks breakfast early in the morning', () => expect(defaultPeriod(sections, timeToMinutes('05:00'))).toBe('Breakfast'));
  it('stays on the last meal after dinner closes', () => expect(defaultPeriod(sections, timeToMinutes('22:00'))).toBe('Dinner'));
  it('picks the first meal for another day (no "now")', () => expect(defaultPeriod(sections, null)).toBe('Breakfast'));
  it('returns null when the hall is closed', () => expect(defaultPeriod([], 600)).toBeNull());
});

describe('dates', () => {
  it('uses Champaign time, not UTC', () => {
    // 2026-12-01 03:30 UTC is still Nov 30, 9:30 PM in Champaign (CST, UTC-6).
    const t = new Date('2026-12-01T03:30:00Z');
    expect(campusDate(t)).toBe('2026-11-30');
    expect(campusMinutes(t)).toBe(21 * 60 + 30);
  });
  it('adds days across months', () => expect(addDays('2026-11-30', 1)).toBe('2026-12-01'));
  it('formats times', () => {
    expect(formatTime('16:30:00')).toBe('4:30 PM');
    expect(formatTime('07:00:00')).toBe('7:00 AM');
    expect(formatTime('12:15:00')).toBe('12:15 PM');
  });
});
