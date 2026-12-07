import { describe, expect, it } from 'vitest';
import { bodyFormFrom, convertBodyForm, customRatePct, parseBodyForm, parseMaintenance, presetLabel } from '../src/lib/onboarding-form';
import { DEFAULT_PROFILE, lbToKg, validateBody } from '../src/lib/profile';

const imperial = { age: '20', ft: '5', inches: '10', cm: '', weight: '170', bodyFat: '' };

describe('parseBodyForm', () => {
  it('reads lb / ft-in into metric', () => {
    const p = parseBodyForm(imperial, 'imperial');
    expect(p.ageYears).toBe(20);
    expect(p.heightCm).toBeCloseTo(177.8);
    expect(p.weightKg).toBeCloseTo(77.11, 1);
    expect(p.bodyFatPct).toBeNull();
  });
  it('reads kg / cm, and accepts a comma decimal', () => {
    const p = parseBodyForm({ ...imperial, cm: '178', weight: '77,5' }, 'metric');
    expect(p.heightCm).toBe(178);
    expect(p.weightKg).toBe(77.5);
  });
  it('treats blank inches as 0 (6 ft = 6 ft 0 in)', () => {
    expect(parseBodyForm({ ...imperial, ft: '6', inches: '' }, 'imperial').heightCm).toBeCloseTo(182.88);
  });
  it('blank or junk fields fail validation with a message', () => {
    const p = parseBodyForm({ age: '', ft: '', inches: '', cm: '', weight: 'abc', bodyFat: '' }, 'imperial');
    expect(Object.keys(validateBody(p)).sort()).toEqual(['age', 'height', 'weight']);
  });
});

describe('convertBodyForm', () => {
  it('converts what was typed when switching units', () => {
    const m = convertBodyForm(imperial, 'imperial', 'metric');
    expect(m.cm).toBe('178');
    expect(m.weight).toBe('77.1');
    const back = convertBodyForm(m, 'metric', 'imperial');
    expect([back.ft, back.inches, back.weight]).toEqual(['5', '10', '170']);
  });
});

describe('bodyFormFrom', () => {
  it('is blank for a new user and pre-filled when editing', () => {
    expect(bodyFormFrom(null, 'imperial').weight).toBe('');
    const f = bodyFormFrom({ ...DEFAULT_PROFILE, weightKg: lbToKg(170), heightCm: 177.8 }, 'imperial');
    expect([f.ft, f.inches, f.weight]).toEqual(['5', '10', '170']);
  });
});

describe('presetLabel', () => {
  it('shows the preset as lb or kg per week for this person', () => {
    expect(presetLabel('cut', 0.75, lbToKg(170), 'imperial')).toBe('Standard · ~1.3 lb/wk');
    expect(presetLabel('bulk', 0.25, 80, 'metric')).toBe('Lean · ~0.2 kg/wk');
  });
});

describe('customRatePct', () => {
  const w = lbToKg(170);
  it('turns lb per week into % of body weight', () => {
    expect(customRatePct('1.7', 'imperial', w)).toEqual({ pct: 1 });
    expect(customRatePct('0.5', 'metric', 80)).toEqual({ pct: 0.63 });
  });
  it('rejects blanks, zero and unrealistic rates (> 2%/wk) with a reason', () => {
    expect(customRatePct('', 'imperial', w)).toHaveProperty('error');
    expect(customRatePct('0', 'imperial', w)).toHaveProperty('error');
    expect(customRatePct('5', 'imperial', w)).toEqual({
      error: "That's more than 2% of your body weight a week. Pick 3.4 lb a week or less.",
      kind: 'tooFast',
    });
    expect(customRatePct('abc', 'imperial', w)).toMatchObject({ kind: 'invalid' });
  });
});

describe('parseMaintenance ("I know my maintenance")', () => {
  it('accepts a sensible number and rounds it', () => {
    expect(parseMaintenance('2500')).toEqual({ kcal: 2500 });
    expect(parseMaintenance(' 2549.6 ')).toEqual({ kcal: 2550 });
  });
  it('explains blanks, junk and impossible numbers instead of ignoring them', () => {
    const msg = { error: 'Enter your maintenance between 1,000 and 6,000 kcal a day.' };
    expect(parseMaintenance('')).toEqual(msg);
    expect(parseMaintenance('abc')).toEqual(msg);
    expect(parseMaintenance('250')).toEqual(msg); // a missing zero
    expect(parseMaintenance('25000')).toEqual(msg); // an extra zero
  });
});
