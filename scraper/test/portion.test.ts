import { describe, expect, it } from 'vitest';
import { scaleNutrition, toPortion } from '../src/portion.js';
import type { Nutrition } from '../src/types.js';

const label = (servingSize: string, servingGrams: number | null, calories: number, protein: number): Nutrition => ({
  servingSize, servingGrams, calories, protein, totalCarbs: 10, totalFat: 5, saturatedFat: 1, transFat: 0,
  fiber: 1, sugars: 1, cholesterol: 10, sodium: 100,
});

// The 3 real batch-sized labels from UIUC on 2026-11-19.
const tortillas = label('460 EA (16329g)', 16329, 50950, 1354);
const meatballs = label('10# Case (4536g)', 4536, 15470, 534);
const pizza = label('Pizza (1255g)', 1255, 2970, 121);

describe('toPortion', () => {
  it('leaves normal labels alone', () => {
    const chicken = label('Piece (122g)', 122, 170, 23);
    expect(toPortion('Herb Grilled Chicken Thighs', chicken)).toEqual({
      status: 'ok', label: null, grams: 122, batchGrams: null, nutrition: chicken,
    });
  });

  it('scales by the count when the label has one (exact)', () => {
    const p = toPortion('Freshly-Pressed Flour Tortillas', tortillas);
    expect(p.status).toBe('scaled');
    expect(p.label).toBe('1 each (35.5 g)');
    expect(p.batchGrams).toBe(16329);
    expect(p.nutrition.calories).toBe(111); // 50950 / 460
    expect(p.nutrition.protein).toBe(2.9); // 1354 / 460
  });

  it('estimates a whole pizza as 1/8 slices', () => {
    const p = toPortion('Margherita Pizza', pizza);
    expect(p.status).toBe('estimated');
    expect(p.label).toBe('≈ 1 slice (1/8 pizza)');
    expect(p.grams).toBe(156.9);
    expect(p.nutrition.calories).toBe(371); // 2970 / 8
    expect(p.nutrition.protein).toBe(15.1);
  });

  it('estimates meatballs as a 3 oz (85 g) portion, using the exact per-gram density', () => {
    const p = toPortion('Italian Beef Meatballs', meatballs);
    expect(p.status).toBe('estimated');
    expect(p.label).toBe('≈ 3 meatballs (85 g)');
    expect(p.batchGrams).toBe(4536);
    expect(p.nutrition.calories).toBe(290); // 15470 * 85 / 4536
    expect(p.nutrition.protein).toBe(10);
  });

  it('uses 85 g for other meats and 140 g for anything else', () => {
    expect(toPortion('BBQ Pulled Pork', label('Pan (5000g)', 5000, 9000, 700)).label).toBe('≈ 1 portion (85 g)');
    expect(toPortion('Baked Ziti', label('Pan (5000g)', 5000, 7000, 300)).label).toBe('≈ 1 portion (140 g)');
  });

  it('reads case packs like "40/4oz" as one 4 oz unit (exact)', () => {
    // Real UIUC label: Turkey Burgers [40/4oz (4536g)], 6760 kcal
    const p = toPortion('Turkey Burgers', label('40/4oz (4536g)', 4536, 6760, 700));
    expect(p.status).toBe('scaled');
    expect(p.label).toBe('1 each (4 oz, 113.4 g)');
    expect(p.nutrition.calories).toBe(169); // 6760 / 40
  });

  it('slices packs of whole cakes ("8/14.1oz") into 1/8 of one cake', () => {
    const p = toPortion('Daiya New York Cheezecake', label('8/14.1oz (3198g)', 3198, 11510, 95));
    expect(p.status).toBe('estimated');
    expect(p.label).toBe('≈ 1 slice (1/8 cake)');
    expect(p.grams).toBe(50); // 14.1 oz = 399.7 g, / 8
  });

  it('portions cheese slices as 1 oz', () => {
    expect(toPortion('Plant-Based Cheddar Cheeze Slices', label('5/2.2# (5000g)', 5000, 16070, 180)).nutrition.calories).toBe(90);
  });

  it('portions sauces as ~2 Tbsp', () => {
    const p = toPortion('Thai Basil Sauce', label('Gallon (5314g)', 5314, 3930, 262));
    expect(p.label).toBe('≈ 2 Tbsp (30 g)');
    expect(p.nutrition.calories).toBe(22);
  });

  it('marks batch-sized labels with no weight as suspect', () => {
    expect(toPortion('Mystery Tray', label('1 Tray', null, 9000, 200)).status).toBe('suspect');
  });

  it('does not scale small legit counts like "2 EA" cookies', () => {
    expect(toPortion('Cookies', label('2 EA (60g)', 60, 280, 3)).status).toBe('ok');
  });
});

describe('scaleNutrition', () => {
  it('re-portions from the batch weight, e.g. a pizza cut into 10 slices', () => {
    expect(scaleNutrition(pizza, 1255 / 10, 1255).calories).toBe(297);
  });
  it('keeps nulls as null', () => {
    expect(scaleNutrition({ ...pizza, fiber: null }, 100, 1255).fiber).toBeNull();
  });
});
