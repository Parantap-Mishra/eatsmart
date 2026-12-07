/**
 * The user's profile: what onboarding asks, saved on the phone as JSON.
 * Body numbers are always stored in METRIC; `units` only changes what the
 * screens show and accept.
 */

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra';
export type Goal = 'cut' | 'maintain' | 'bulk';
export type Diet = 'none' | 'vegetarian' | 'vegan' | 'jain';
export type Units = 'imperial' | 'metric';
export type Appearance = 'system' | 'light' | 'dark';
export type HallMeal = 'breakfast' | 'lunch' | 'dinner';

export const MEATS = ['beef', 'pork', 'chicken', 'turkey', 'lamb', 'fish', 'shellfish'] as const;
export type Meat = (typeof MEATS)[number];

/** UIUC's allergen tags (their label wording), minus Pork, which lives under meats. */
export const ALLERGENS = [
  'Milk', 'Eggs', 'Peanuts', 'Tree Nuts', 'Soy', 'Wheat', 'Gluten', 'Sesame', 'Fish', 'Shellfish',
  'Coconut', 'Corn', 'Sulfites', 'MSG', 'Red Dye', 'Gelatin', 'Alcohol',
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export interface Profile {
  version: 1;
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct: number | null; // optional; switches BMR to Katch-McArdle
  activity: Activity;
  goal: Goal;
  ratePctPerWeek: number; // of body weight, always >= 0 (0 for maintain)
  mealsAtHall: HallMeal[];
  diet: Diet;
  halal: boolean;
  kosher: boolean;
  avoidMeats: Meat[];
  allergies: Allergen[];
  maintenanceOverride: number | null; // "I know my maintenance" (kcal/day)
  units: Units;
  appearance: Appearance;
}

export const ACTIVITY: Record<Activity, { label: string; detail: string; factor: number }> = {
  sedentary: { label: 'Mostly sitting', detail: 'Classes and desk work, little exercise', factor: 1.2 },
  light: { label: 'Lightly active', detail: 'Walking around campus, exercise 1–3 days a week', factor: 1.375 },
  moderate: { label: 'Moderately active', detail: 'Exercise 3–5 days a week', factor: 1.55 },
  very: { label: 'Very active', detail: 'Hard training 6–7 days a week', factor: 1.725 },
  extra: { label: 'Athlete', detail: 'Training twice a day or a physical job', factor: 1.9 },
};

/** Goal-rate presets, % of body weight per week (PLAN.md Decisions). */
export const RATE_PRESETS: Record<Exclude<Goal, 'maintain'>, { label: string; pct: number }[]> = {
  cut: [
    { label: 'Gentle', pct: 0.5 },
    { label: 'Standard', pct: 0.75 },
    { label: 'Fast', pct: 1 },
  ],
  bulk: [
    { label: 'Lean', pct: 0.25 },
    { label: 'Standard', pct: 0.5 },
  ],
};

/** Recommended ranges (% of body weight per week). Outside them is allowed, with a message. */
export const RECOMMENDED_RATE: Record<Exclude<Goal, 'maintain'>, { min: number; max: number }> = {
  cut: { min: 0.5, max: 1 },
  bulk: { min: 0.25, max: 0.5 },
};

export const DEFAULT_PROFILE: Profile = {
  version: 1,
  sex: 'male',
  ageYears: 19,
  heightCm: 175,
  weightKg: 70,
  bodyFatPct: null,
  activity: 'light',
  goal: 'maintain',
  ratePctPerWeek: 0,
  mealsAtHall: ['breakfast', 'lunch', 'dinner'],
  diet: 'none',
  halal: false,
  kosher: false,
  avoidMeats: [],
  allergies: [],
  maintenanceOverride: null,
  units: 'imperial',
  appearance: 'system',
};

// ---------- unit conversions (exact factors) ----------
export const LB_PER_KG = 2.20462262;
export const CM_PER_IN = 2.54;

export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;
export const ftInToCm = (ft: number, inches: number) => (ft * 12 + inches) * CM_PER_IN;
export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(totalIn / 12), inches: totalIn % 12 };
}

// ---------- validation (onboarding "About you") ----------
export const LIMITS = {
  age: { min: 16, max: 80 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 35, max: 250 },
  bodyFat: { min: 3, max: 60 },
  rate: { min: 0.05, max: 2 }, // % per week; outside this isn't a realistic plan at all
  maintenance: { min: 1000, max: 6000 },
} as const;

export type BodyErrors = Partial<Record<'age' | 'height' | 'weight' | 'bodyFat', string>>;

/** Checks the "About you" numbers. Returns {} when everything is valid. */
export function validateBody(p: Pick<Profile, 'ageYears' | 'heightCm' | 'weightKg' | 'bodyFatPct'>): BodyErrors {
  const e: BodyErrors = {};
  const bad = (v: number, r: { min: number; max: number }) => !Number.isFinite(v) || v < r.min || v > r.max;
  if (bad(p.ageYears, LIMITS.age)) e.age = `Enter an age between ${LIMITS.age.min} and ${LIMITS.age.max}.`;
  if (bad(p.heightCm, LIMITS.heightCm)) e.height = 'Enter a height between 4 ft and 7 ft 6 in (120–230 cm).';
  if (bad(p.weightKg, LIMITS.weightKg)) e.weight = 'Enter a weight between 77 and 550 lb (35–250 kg).';
  if (p.bodyFatPct !== null && bad(p.bodyFatPct, LIMITS.bodyFat)) {
    e.bodyFat = `Body fat should be between ${LIMITS.bodyFat.min}% and ${LIMITS.bodyFat.max}%, or leave it blank.`;
  }
  return e;
}

/** Makes a parsed JSON value a safe Profile (fills anything missing from defaults). */
export function normalizeProfile(raw: unknown): Profile {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Profile>;
  return { ...DEFAULT_PROFILE, ...r, version: 1 };
}
