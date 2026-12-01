import { describe, expect, it } from 'vitest';
import { buildRows, fromDishRow, retentionCutoff, toDishRow } from '../src/db.js';
import type { DayMenu, MenuItem, Nutrition } from '../src/types.js';

const nutrition: Nutrition = {
  servingSize: 'Each (113g)', servingGrams: 113, calories: 310, protein: 30, totalCarbs: 1, totalFat: 21,
  saturatedFat: 8, transFat: 1, fiber: 0, sugars: 0, cholesterol: 90, sodium: 380,
};
const burger = (station: string, n: Nutrition | null = nutrition): MenuItem => ({
  name: 'Halal Beef Burger', station, course: 'Entrees', servingSize: 'Each', traits: ['Halal'], nutrition: n,
  portion: n ? { status: 'ok', label: null, grams: 113, batchGrams: null } : null,
});

const day: DayMenu = {
  date: '2026-11-19',
  scrapedAt: '2026-11-19T12:00:00Z',
  source: 'test',
  halls: [
    {
      id: 'isr', name: 'ISR',
      meals: [
        { meal: 'Lunch', start: '10:30', end: '14:00', items: [burger('Grillworks'), burger('Inclusive Solutions'), burger('Grillworks')] },
        { meal: 'Dinner', start: null, end: null, items: [burger('Grillworks', null)] },
      ],
      allDay: [{ section: 'Salad Bar', items: [{ ...burger('Build Your Own'), name: 'Grilled Chicken' }] }],
    },
  ],
};

describe('buildRows', () => {
  const rows = buildRows(day);

  it('stores each dish once, keeping the version with nutrition', () => {
    expect(rows.dishes.map((d) => d.key).sort()).toEqual(['grilled chicken|each', 'halal beef burger|each']);
    expect(rows.dishes.find((d) => d.name === 'Halal Beef Burger')!.calories).toBe(310);
  });

  it('dedupes menu rows on (hall, period, station, dish) and marks all-day sections', () => {
    expect(rows.menu.map((m) => `${m.period}/${m.station}/${m.is_all_day}`)).toEqual([
      'Lunch/Grillworks/false',
      'Lunch/Inclusive Solutions/false',
      'Dinner/Grillworks/false',
      'Salad Bar/Build Your Own/true',
    ]);
  });

  it('only saves hours for meals that have them', () => {
    expect(rows.hours).toEqual([{ date: '2026-11-19', hall_id: 'isr', meal: 'Lunch', start_time: '10:30', end_time: '14:00' }]);
  });
});

describe('retentionCutoff', () => {
  it('keeps 7 days including today', () => {
    expect(retentionCutoff('2026-11-19', 7)).toBe('2026-11-13'); // keeps 13..19, deletes 12 and older
  });
  it('crosses month and year boundaries', () => {
    expect(retentionCutoff('2026-12-03', 7)).toBe('2026-11-27');
    expect(retentionCutoff('2027-01-02', 7)).toBe('2026-12-27');
  });
  it('keepDays = 1 keeps only today', () => {
    expect(retentionCutoff('2026-11-19', 1)).toBe('2026-11-19');
  });
});

describe('dish row mapping', () => {
  it('round-trips nutrition through a database row', () => {
    expect(fromDishRow(toDishRow(burger('Grillworks')))).toEqual(nutrition);
  });
  it('turns Postgres numeric strings back into numbers', () => {
    const row = { ...toDishRow(burger('Grillworks')), calories: '310' as unknown as number };
    expect(fromDishRow(row).calories).toBe(310);
  });
  it('stores portion info for re-portioned dishes', () => {
    const pizzaSlice: MenuItem = {
      ...burger('Saporito Pizza'), name: 'Margherita Pizza',
      portion: { status: 'estimated', label: '≈ 1 slice (1/8 pizza)', grams: 156.9, batchGrams: 1255 },
    };
    expect(toDishRow(pizzaSlice)).toMatchObject({
      nutrition_status: 'estimated', portion_label: '≈ 1 slice (1/8 pizza)', portion_grams: 156.9, batch_grams: 1255,
    });
  });
  it('keeps the menu serving size when there is no nutrition label', () => {
    expect(toDishRow(burger('Grillworks', null))).toMatchObject({ serving_size: 'Each', calories: null });
  });
});

describe('ingredients and meat tags in dish rows', () => {
  it('saves ingredients and derives meat tags (UIUC never tags beef)', () => {
    const chili: MenuItem = {
      name: 'Beef Chili', station: 'Soups', course: 'Soups', servingSize: '1 Cup', traits: ['Corn'],
      nutrition: { ...nutrition, ingredients: 'GROUND BEEF, KIDNEY BEANS, TOMATOES' },
      portion: { status: 'ok', label: null, grams: 245, batchGrams: null },
    };
    expect(toDishRow(chili)).toMatchObject({ ingredients: 'GROUND BEEF, KIDNEY BEANS, TOMATOES', meat_tags: ['beef'] });
  });
  it('still tags from the name and UIUC traits when there is no label', () => {
    expect(toDishRow({ ...burger('Grillworks', null), name: 'Smoked Deli Ham', traits: ['Pork'] })).toMatchObject({
      ingredients: null, meat_tags: ['pork'],
    });
  });
});
