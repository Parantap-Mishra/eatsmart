import { describe, expect, it } from 'vitest';
import {
  cmToFtIn, DEFAULT_PROFILE, ftInToCm, kgToLb, lbToKg, normalizeProfile, validateBody, type Profile,
} from '../src/lib/profile';
import { bmr, computeTargets, goalSummary, rateMessage } from '../src/lib/targets';

// The mockup example: 20 y/o male, 5'10", 170 lb, moderately active, standard cut.
const example: Profile = {
  ...DEFAULT_PROFILE,
  sex: 'male',
  ageYears: 20,
  heightCm: ftInToCm(5, 10),
  weightKg: lbToKg(170),
  activity: 'moderate',
  goal: 'cut',
  ratePctPerWeek: 0.75,
};

describe('bmr', () => {
  it('uses Mifflin-St Jeor by default (men +5, women −161)', () => {
    // 10×70 + 6.25×175 − 5×19 = 1698.75
    expect(bmr({ sex: 'male', ageYears: 19, heightCm: 175, weightKg: 70, bodyFatPct: null }).kcal).toBeCloseTo(1703.75);
    expect(bmr({ sex: 'female', ageYears: 19, heightCm: 175, weightKg: 70, bodyFatPct: null }).kcal).toBeCloseTo(1537.75);
  });
  it('switches to Katch-McArdle when body fat is known (uses lean mass)', () => {
    const r = bmr({ sex: 'male', ageYears: 19, heightCm: 175, weightKg: 80, bodyFatPct: 20 });
    expect(r.formula).toBe('Katch-McArdle');
    expect(r.kcal).toBeCloseTo(370 + 21.6 * 64); // 64 kg lean
  });
});

describe('computeTargets', () => {
  it('matches the worked example from the mockup', () => {
    const t = computeTargets(example);
    expect(t.bmr).toBe(1787);
    expect(t.maintenance).toBe(2770);
    expect(t.calories).toBe(2130); // 2770 − 638, rounded to 10
    expect(t.weeklyChangeLb).toBe(-1.3);
    expect(t.proteinG).toBe(154); // 2.0 g/kg on a cut
    expect(t.fatG).toBe(59); // 25% of calories
    expect(t.carbsG).toBe(246); // the rest
  });

  it('macros add back up to the calorie target (within rounding)', () => {
    const t = computeTargets(example);
    expect(Math.abs(t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9 - t.calories)).toBeLessThanOrEqual(8);
  });

  it('maintain = maintenance calories, no weekly change', () => {
    const t = computeTargets({ ...example, goal: 'maintain', ratePctPerWeek: 0 });
    expect(t.calories).toBe(2770);
    expect(t.dailyDelta).toBe(0);
    expect(t.proteinG).toBe(139); // 1.8 g/kg
  });

  it('bulk adds calories', () => {
    const t = computeTargets({ ...example, goal: 'bulk', ratePctPerWeek: 0.25 });
    expect(t.dailyDelta).toBe(212); // 0.25% of 77.1 kg × 7700 / 7
    expect(t.weeklyChangeLb).toBe(0.4);
  });

  it('respects "I know my maintenance"', () => {
    const t = computeTargets({ ...example, maintenanceOverride: 3000 });
    expect(t.maintenance).toBe(3000);
    expect(t.maintenanceIsOverride).toBe(true);
    expect(t.calories).toBe(2360);
  });

  it('keeps a fat floor of 0.55 g/kg and never returns negative carbs', () => {
    const t = computeTargets({ ...example, maintenanceOverride: 1200, ratePctPerWeek: 1 });
    expect(t.fatG).toBeGreaterThanOrEqual(Math.round(0.55 * example.weightKg));
    expect(t.carbsG).toBeGreaterThanOrEqual(0);
  });
});

describe('rateMessage', () => {
  const w = lbToKg(170); // recommended for 170 lb: cut 0.9–1.7 lb/wk, bulk 0.4–0.9 lb/wk

  it('is quiet inside the recommended ranges, including the edges and the presets', () => {
    expect(rateMessage('cut', 0.5, w, 'imperial')).toBeNull();
    expect(rateMessage('cut', 0.75, w, 'imperial')).toBeNull();
    expect(rateMessage('cut', 1, w, 'imperial')).toBeNull();
    expect(rateMessage('bulk', 0.25, w, 'imperial')).toBeNull();
    expect(rateMessage('bulk', 0.5, w, 'imperial')).toBeNull();
    expect(rateMessage('maintain', 5, w, 'imperial')).toBeNull();
  });

  it('warns when faster, naming their rate and the recommended range in lb', () => {
    expect(rateMessage('cut', 1.47, w, 'imperial')).toEqual({
      tone: 'warning',
      text: '2.5 lb a week is more than the recommended 0.9–1.7 lb a week for you. Cutting this fast makes it easier to lose muscle and harder to stick with.',
    });
    expect(rateMessage('bulk', 0.8, w, 'imperial')?.text).toBe(
      '1.4 lb a week is more than the recommended 0.4–0.9 lb a week for you. At this rate most of the extra weight is likely to be fat, not muscle.',
    );
  });

  it('gives a calmer note when slower than recommended', () => {
    expect(rateMessage('cut', 0.29, w, 'imperial')).toEqual({
      tone: 'note',
      text: "0.5 lb a week is less than the recommended 0.9–1.7 lb a week for you. That's fine, results will just take longer.",
    });
    expect(rateMessage('bulk', 0.1, w, 'imperial')?.tone).toBe('note');
  });

  it('uses kg for metric', () => {
    expect(rateMessage('cut', 1.5, 80, 'metric')?.text).toMatch(/^1\.2 kg a week is more than the recommended 0\.4–0\.8 kg a week/);
  });
});

describe('goalSummary', () => {
  it('reads naturally', () => {
    const t = computeTargets(example);
    expect(goalSummary(example, t)).toBe('Cut · ~1.3 lb per week');
    expect(goalSummary({ ...example, goal: 'maintain' }, t)).toBe('Maintain your weight');
  });
});

describe('units', () => {
  it('converts both ways', () => {
    expect(kgToLb(lbToKg(170))).toBeCloseTo(170);
    expect(ftInToCm(5, 10)).toBeCloseTo(177.8);
    expect(cmToFtIn(177.8)).toEqual({ ft: 5, inches: 10 });
    expect(cmToFtIn(182.88)).toEqual({ ft: 6, inches: 0 });
  });
});

describe('validateBody', () => {
  it('accepts sensible numbers and an empty body fat', () => {
    expect(validateBody({ ageYears: 20, heightCm: 178, weightKg: 77, bodyFatPct: null })).toEqual({});
  });
  it('flags each bad field with a message', () => {
    const e = validateBody({ ageYears: 9, heightCm: 50, weightKg: NaN, bodyFatPct: 80 });
    expect(Object.keys(e).sort()).toEqual(['age', 'bodyFat', 'height', 'weight']);
  });
});

describe('normalizeProfile', () => {
  it('fills missing fields from defaults (e.g. an older saved profile)', () => {
    const p = normalizeProfile({ weightKg: 80, goal: 'bulk' });
    expect(p.weightKg).toBe(80);
    expect(p.goal).toBe('bulk');
    expect(p.appearance).toBe('system');
  });
  it('survives garbage', () => {
    expect(normalizeProfile(null)).toEqual(DEFAULT_PROFILE);
  });
});
