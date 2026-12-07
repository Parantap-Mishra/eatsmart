/**
 * Daily calorie + macro targets (PLAN.md Decisions, "How targets are calculated"):
 *   BMR      Mifflin-St Jeor, or Katch-McArdle when body fat % is known
 *   TDEE     BMR × activity factor = maintenance (or the user's own number)
 *   Calories maintenance ± weekly rate × 7700 kcal/kg ÷ 7
 *   Protein  g per kg body weight: cut 2.0, maintain/bulk 1.8
 *   Fat      25% of calories, at least 0.55 g/kg (~0.25 g/lb)
 *   Carbs    whatever calories are left
 * Every number a user sees comes from here, so it's all unit-tested.
 */
import { ACTIVITY, kgToLb, RECOMMENDED_RATE, type Goal, type Profile, type Units } from './profile';

export const KCAL_PER_KG_FAT = 7700; // ≈ 3500 kcal per lb
const PROTEIN_G_PER_KG: Record<Goal, number> = { cut: 2.0, maintain: 1.8, bulk: 1.8 };
const FAT_SHARE = 0.25;
const FAT_MIN_G_PER_KG = 0.55;

export interface Targets {
  bmr: number; // kcal/day at rest
  formula: 'Mifflin-St Jeor' | 'Katch-McArdle';
  maintenance: number; // kcal/day
  maintenanceIsOverride: boolean;
  dailyDelta: number; // kcal/day vs maintenance (negative = deficit)
  weeklyChangeLb: number; // signed, e.g. -1.3
  calories: number; // rounded to 10
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export function bmr(p: Pick<Profile, 'sex' | 'ageYears' | 'heightCm' | 'weightKg' | 'bodyFatPct'>) {
  if (p.bodyFatPct !== null) {
    const leanKg = p.weightKg * (1 - p.bodyFatPct / 100);
    return { kcal: 370 + 21.6 * leanKg, formula: 'Katch-McArdle' as const };
  }
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.ageYears;
  return { kcal: base + (p.sex === 'male' ? 5 : -161), formula: 'Mifflin-St Jeor' as const };
}

export function computeTargets(p: Profile): Targets {
  const b = bmr(p);
  const estimated = b.kcal * ACTIVITY[p.activity].factor;
  const maintenance = p.maintenanceOverride ?? estimated;

  const sign = p.goal === 'cut' ? -1 : p.goal === 'bulk' ? 1 : 0;
  const weeklyKg = (sign * p.ratePctPerWeek * p.weightKg) / 100;
  const dailyDelta = (weeklyKg * KCAL_PER_KG_FAT) / 7;
  const calories = Math.round((maintenance + dailyDelta) / 10) * 10;

  const proteinG = Math.round(PROTEIN_G_PER_KG[p.goal] * p.weightKg);
  const fatG = Math.round(Math.max((FAT_SHARE * calories) / 9, FAT_MIN_G_PER_KG * p.weightKg));
  const carbsG = Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));

  return {
    bmr: Math.round(b.kcal),
    formula: b.formula,
    maintenance: Math.round(maintenance),
    maintenanceIsOverride: p.maintenanceOverride !== null,
    dailyDelta: Math.round(dailyDelta),
    weeklyChangeLb: Math.round(kgToLb(weeklyKg) * 10) / 10,
    calories,
    proteinG,
    carbsG,
    fatG,
  };
}

export interface RateMessage {
  /** 'warning' = faster than recommended (a real downside); 'note' = slower (fine, just takes longer). */
  tone: 'warning' | 'note';
  text: string;
}

/**
 * Says how a chosen rate compares with the recommended range, in the person's
 * own units: "2.5 lb a week is more than the recommended 0.9–1.7 lb a week for you."
 * Null when it's inside the range (or maintaining).
 */
export function rateMessage(goal: Goal, ratePctPerWeek: number, weightKg: number, units: Units): RateMessage | null {
  if (goal === 'maintain') return null;
  const { min, max } = RECOMMENDED_RATE[goal];
  // A tiny tolerance so presets that round to the edge (e.g. exactly 1%) never trigger it.
  if (ratePctPerWeek >= min - 0.005 && ratePctPerWeek <= max + 0.005) return null;

  const amount = (pct: number) => {
    const kg = (pct / 100) * weightKg;
    return units === 'imperial' ? `${Math.round(kgToLb(kg) * 10) / 10} lb` : `${Math.round(kg * 100) / 100} kg`;
  };
  const yours = amount(ratePctPerWeek);
  const range = `${amount(min).replace(/ (lb|kg)$/, '')}–${amount(max)} a week`;

  if (ratePctPerWeek > max) {
    return {
      tone: 'warning',
      text:
        goal === 'cut'
          ? `${yours} a week is more than the recommended ${range} for you. Cutting this fast makes it easier to lose muscle and harder to stick with.`
          : `${yours} a week is more than the recommended ${range} for you. At this rate most of the extra weight is likely to be fat, not muscle.`,
    };
  }
  return {
    tone: 'note',
    text:
      goal === 'cut'
        ? `${yours} a week is less than the recommended ${range} for you. That's fine, results will just take longer.`
        : `${yours} a week is less than the recommended ${range} for you. That's fine for a very lean bulk, muscle gain will just be slower.`,
  };
}

/** "Cut · ~1.3 lb per week" for the targets screen. */
export function goalSummary(p: Profile, t: Targets): string {
  if (p.goal === 'maintain') return 'Maintain your weight';
  const lb = Math.abs(t.weeklyChangeLb);
  return `${p.goal === 'cut' ? 'Cut' : 'Bulk'} · ~${lb} lb per week`;
}
