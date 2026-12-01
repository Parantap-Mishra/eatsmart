/**
 * Some UIUC labels describe a whole batch ("460 EA", "10# Case", a whole pizza)
 * instead of one serving. The per-gram numbers on those labels are still
 * exact. Only the portion is missing. This turns a raw label into ONE
 * sensible portion and says honestly how we got it.
 *
 *   ok         normal label, used as-is (almost every dish)
 *   scaled     label had a count ("460 EA"), so we divided. Exact.
 *   estimated  no count, so we picked a reference portion. Approximate, shown as "≈ … estimated".
 *   suspect    batch-sized but no weight to scale by. Don't use the numbers.
 */
import type { Nutrition } from './types.js';

export type PortionStatus = 'ok' | 'scaled' | 'estimated' | 'suspect';

export interface Portion {
  status: PortionStatus;
  label: string | null; // "1 slice (1/8 pizza)", shown to the user for non-ok dishes
  grams: number | null; // weight of the portion the nutrition describes
  batchGrams: number | null; // whole-batch weight, so the app can re-portion ("cut into 10")
  nutrition: Nutrition; // nutrition for ONE portion
}

/** A normal dining-hall serving is far below these (99% of UIUC dishes are under ~510 kcal). */
export const BATCH_KCAL = 1500;
export const BATCH_GRAMS = 1000;

/** Reference portions, in the spirit of FDA "amounts customarily consumed". */
const PIZZA_SLICES = 8;
const MEAT_PORTION_G = 85; // 3 oz cooked meat
const DEFAULT_PORTION_G = 140; // ~1 cup / one plated portion of a mixed dish
const SAUCE_PORTION_G = 30; // ~2 Tbsp
const OZ_TO_G = 28.3495;
const SAUCE_WORDS = /\b(sauce|mayo|mayonnaise|dressing|aioli|syrup|gravy|salsa|dip)\b/i;
const MEAT_WORDS = /\b(meatballs?|chicken|beef|pork|turkey|ham|sausage|steak|fish|salmon|tilapia|cod|shrimp|tofu)\b/i;

export function toPortion(name: string, label: Nutrition): Portion {
  const ok: Portion = { status: 'ok', label: null, grams: label.servingGrams, batchGrams: null, nutrition: label };
  const grams = label.servingGrams;
  const isBatch = (label.calories ?? 0) > BATCH_KCAL || (grams ?? 0) > BATCH_GRAMS;
  if (!isBatch) return ok;
  if (!grams) return { ...ok, status: 'suspect' };

  // 1. A count on the label: "460 EA (16329g)" means divide by 460. Exact.
  const count = /^\s*(\d+(?:\.\d+)?)\s*(ea|each|pcs?|pieces?|slices?)\b/i.exec(label.servingSize);
  if (count && Number(count[1]) >= 2) {
    const n = Number(count[1]);
    return portion('scaled', `1 each (${round(grams / n)} g)`, grams / n, grams, label);
  }

  // 1b. Case packs "count/size": "40/4oz" = 40 patties of 4 oz. If each unit is a
  //     single serving (<= 8 oz), one portion = one unit. Exact. Bigger units
  //     ("8/14.1oz" whole cheesecakes, "5/2.2#" bags) fall through to estimates.
  const pack = /^\s*(\d+)\s*\/\s*(\d+(?:\.\d+)?)\s*oz\b/i.exec(label.servingSize);
  if (pack && Number(pack[1]) >= 2 && Number(pack[2]) <= 8) {
    const unitG = Number(pack[2]) * OZ_TO_G;
    return portion('scaled', `1 each (${round(Number(pack[2]))} oz, ${round(unitG)} g)`, unitG, grams, label);
  }

  // 1c. Packs of whole cakes/pies ("8/14.1oz"): one slice = 1/8 of one unit.
  if (pack && Number(pack[1]) >= 2 && /\b(cake|cheesecake|cheezecake|pie)\b/i.test(name)) {
    const sliceG = (Number(pack[2]) * OZ_TO_G) / 8;
    return portion('estimated', `≈ 1 slice (1/8 cake)`, sliceG, grams, label);
  }

  // 2. A whole pizza: one slice = 1/8.
  if (/pizza/i.test(name)) {
    return portion('estimated', `≈ 1 slice (1/${PIZZA_SLICES} pizza)`, grams / PIZZA_SLICES, grams, label);
  }

  // 3. Bulk food (cases, pans): a reference portion by weight.
  if (/meatballs?/i.test(name)) {
    return portion('estimated', `≈ 3 meatballs (${MEAT_PORTION_G} g)`, MEAT_PORTION_G, grams, label);
  }
  if (/\b(cheese|cheeze)\s+slices?\b/i.test(name)) {
    return portion('estimated', '≈ 1 slice (1 oz, 28 g)', 28, grams, label);
  }
  if (SAUCE_WORDS.test(name)) {
    return portion('estimated', `≈ 2 Tbsp (${SAUCE_PORTION_G} g)`, SAUCE_PORTION_G, grams, label);
  }
  const g = MEAT_WORDS.test(name) ? MEAT_PORTION_G : DEFAULT_PORTION_G;
  return portion('estimated', `≈ 1 portion (${g} g)`, g, grams, label);
}

/** Scales every nutrient by portionGrams / batchGrams. */
export function scaleNutrition(label: Nutrition, portionGrams: number, batchGrams: number): Nutrition {
  const f = portionGrams / batchGrams;
  const s = (v: number | null, digits = 1) => (v === null ? null : round(v * f, digits));
  return {
    servingSize: label.servingSize,
    servingGrams: round(portionGrams),
    calories: s(label.calories, 0),
    protein: s(label.protein),
    totalCarbs: s(label.totalCarbs),
    totalFat: s(label.totalFat),
    saturatedFat: s(label.saturatedFat),
    transFat: s(label.transFat),
    fiber: s(label.fiber),
    sugars: s(label.sugars),
    cholesterol: s(label.cholesterol, 0),
    sodium: s(label.sodium, 0),
    ingredients: label.ingredients,
  };
}

function portion(status: PortionStatus, text: string, grams: number, batchGrams: number, label: Nutrition): Portion {
  return { status, label: text, grams: round(grams), batchGrams, nutrition: scaleNutrition(label, grams, batchGrams) };
}

function round(v: number, digits = 1) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}
