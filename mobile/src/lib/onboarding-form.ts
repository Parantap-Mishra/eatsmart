/**
 * Turns what people type on the onboarding screens (strings, in lb/ft-in or
 * kg/cm) into profile numbers (always metric), and back. Pure + tested.
 */
import { cmToFtIn, ftInToCm, kgToLb, LIMITS, lbToKg, RATE_PRESETS, type Goal, type Profile, type Units } from './profile';

export interface BodyForm {
  age: string;
  ft: string;
  inches: string;
  cm: string;
  weight: string; // lb or kg, depending on units
  bodyFat: string; // optional
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));
const fmt = (v: number, digits = 0) => String(Math.round(v * 10 ** digits) / 10 ** digits);

/** Pre-fills the form from a saved profile (editing), or blank for a new user. */
export function bodyFormFrom(p: Profile | null, units: Units): BodyForm {
  if (!p) return { age: '', ft: '', inches: '', cm: '', weight: '', bodyFat: '' };
  const { ft, inches } = cmToFtIn(p.heightCm);
  return {
    age: String(p.ageYears),
    ft: String(ft),
    inches: String(inches),
    cm: fmt(p.heightCm),
    weight: units === 'imperial' ? fmt(kgToLb(p.weightKg)) : fmt(p.weightKg, 1),
    bodyFat: p.bodyFatPct === null ? '' : String(p.bodyFatPct),
  };
}

/** Parses the form. NaN means "missing or not a number"; validateBody() turns that into a message. */
export function parseBodyForm(f: BodyForm, units: Units) {
  const heightCm =
    units === 'imperial' ? (f.ft.trim() === '' ? NaN : ftInToCm(num(f.ft), f.inches.trim() === '' ? 0 : num(f.inches))) : num(f.cm);
  const weight = num(f.weight);
  return {
    ageYears: num(f.age),
    heightCm,
    weightKg: units === 'imperial' ? lbToKg(weight) : weight,
    bodyFatPct: f.bodyFat.trim() === '' ? null : num(f.bodyFat),
  };
}

/** Switching lb/ft-in ↔ kg/cm converts what's already typed, so nothing is lost. */
export function convertBodyForm(f: BodyForm, from: Units, to: Units): BodyForm {
  if (from === to) return f;
  const parsed = parseBodyForm(f, from);
  const next = { ...f };
  if (Number.isFinite(parsed.heightCm)) {
    const { ft, inches } = cmToFtIn(parsed.heightCm);
    Object.assign(next, { ft: String(ft), inches: String(inches), cm: fmt(parsed.heightCm) });
  }
  if (Number.isFinite(parsed.weightKg)) next.weight = to === 'imperial' ? fmt(kgToLb(parsed.weightKg)) : fmt(parsed.weightKg, 1);
  return next;
}

/** "I know my maintenance": the typed kcal/day, or a reason it can't be used. */
export function parseMaintenance(text: string): { kcal: number } | { error: string } {
  const v = num(text);
  const { min, max } = LIMITS.maintenance;
  if (!Number.isFinite(v) || v < min || v > max) {
    return { error: `Enter your maintenance between ${min.toLocaleString('en-US')} and ${max.toLocaleString('en-US')} kcal a day.` };
  }
  return { kcal: Math.round(v) };
}

/** "Standard · ~1.3 lb/wk" for a preset chip. */
export function presetLabel(goal: Exclude<Goal, 'maintain'>, pct: number, weightKg: number, units: Units): string {
  const preset = RATE_PRESETS[goal].find((r) => r.pct === pct);
  const perWeekKg = (pct / 100) * weightKg;
  const amount = units === 'imperial' ? `${fmt(kgToLb(perWeekKg), 1)} lb` : `${fmt(perWeekKg, 2)} kg`;
  return `${preset?.label ?? 'Custom'} · ~${amount}/wk`;
}

/**
 * A custom "lb (or kg) per week" → % of body weight per week.
 * Returns an error for blanks, zero, or rates no realistic plan uses (> 2%/wk);
 * the softer "outside the recommended range" message is targets.rateMessage().
 */
export function customRatePct(
  text: string,
  units: Units,
  weightKg: number,
): { pct: number } | { error: string; kind: 'invalid' | 'tooFast' } {
  const v = num(text);
  if (!Number.isFinite(v) || v <= 0) return { error: 'Enter how much per week, e.g. 1.', kind: 'invalid' };
  const kg = units === 'imperial' ? lbToKg(v) : v;
  const pct = (kg / weightKg) * 100;
  if (pct > LIMITS.rate.max) {
    const maxAmount = (LIMITS.rate.max / 100) * weightKg;
    const shown = units === 'imperial' ? `${fmt(kgToLb(maxAmount), 1)} lb` : `${fmt(maxAmount, 1)} kg`;
    return { error: `That's more than 2% of your body weight a week. Pick ${shown} a week or less.`, kind: 'tooFast' };
  }
  return { pct: Math.round(pct * 100) / 100 };
}
