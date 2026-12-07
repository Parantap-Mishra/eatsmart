/**
 * First-launch onboarding (also "Edit profile"): 6 short steps, then the
 * targets screen. Nothing is saved until "Looks good".
 *   1 Welcome · 2 About you · 3 Activity · 4 Goal · 5 What you eat · 6 Meals at a hall → Targets
 */
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, Card, Chips, ErrorText, Field, Label, OptionCard, toggle } from '@/components/ui';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useProfile } from '@/hooks/profile-context';
import { useTheme } from '@/hooks/use-theme';
import {
  bodyFormFrom, convertBodyForm, customRatePct, parseBodyForm, parseMaintenance, presetLabel, type BodyForm,
} from '@/lib/onboarding-form';
import {
  ACTIVITY, ALLERGENS, DEFAULT_PROFILE, MEATS, RATE_PRESETS, validateBody,
  type Activity, type BodyErrors, type Diet, type Goal, type HallMeal, type Profile, type Units,
} from '@/lib/profile';
import { computeTargets, goalSummary, rateMessage } from '@/lib/targets';

const STEPS = 6;
const RESULTS = 6; // index of the targets screen (after the 6 steps)

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Onboarding() {
  const { profile, editing, save, cancelEditing } = useProfile();
  const theme = useTheme();
  const [step, setStep] = useState(editing ? 1 : 0);
  const [p, setP] = useState<Profile>(profile ?? DEFAULT_PROFILE);
  const [body, setBody] = useState<BodyForm>(bodyFormFrom(profile, (profile ?? DEFAULT_PROFILE).units));
  const [bodyErrors, setBodyErrors] = useState<BodyErrors>({});
  const [rateChoice, setRateChoice] = useState<string>(() => {
    const presets = p.goal === 'maintain' ? [] : RATE_PRESETS[p.goal];
    return presets.some((r) => r.pct === p.ratePctPerWeek) ? String(p.ratePctPerWeek) : profile ? 'custom' : '';
  });
  const [customRate, setCustomRate] = useState('');
  const [stepError, setStepError] = useState<string | undefined>();
  // "I know my maintenance": the applied number vs. the one being typed (applied only on "Use my number").
  const [maintenanceOverride, setMaintenanceOverride] = useState<number | null>(p.maintenanceOverride);
  const [overrideEditing, setOverrideEditing] = useState(false);
  const [overrideText, setOverrideText] = useState('');
  const [overrideError, setOverrideError] = useState<string | undefined>();

  const set = (changes: Partial<Profile>) => setP((prev) => ({ ...prev, ...changes }));
  const units = p.units;
  const custom = rateChoice === 'custom' && p.goal !== 'maintain' ? customRatePct(customRate, units, p.weightKg) : null;
  const ratePct = p.goal === 'maintain' ? 0 : custom ? ('pct' in custom ? custom.pct : NaN) : Number(rateChoice);
  // The box under the rate: red if the typed number can't be used (live, as you type), else the
  // faster/slower-than-recommended message, else nothing.
  const rateMsg = Number.isFinite(ratePct) ? rateMessage(p.goal, ratePct, p.weightKg, units) : null;
  const rateBox: { tone: MessageTone; title: string; text: string } | null =
    custom && 'error' in custom && customRate.trim() !== ''
      ? { tone: 'error', title: custom.kind === 'tooFast' ? 'Pick a slower rate' : 'Check this number', text: custom.error }
      : rateMsg
        ? {
            tone: rateMsg.tone,
            title: rateMsg.tone === 'warning' ? 'Faster than recommended' : 'Slower than recommended',
            text: rateMsg.text,
          }
        : null;
  const targets = useMemo(
    () => computeTargets({ ...p, ratePctPerWeek: Number.isFinite(ratePct) ? ratePct : 0, maintenanceOverride }),
    [p, ratePct, maintenanceOverride],
  );

  const applyOverride = () => {
    const r = parseMaintenance(overrideText);
    if ('error' in r) return setOverrideError(r.error);
    setMaintenanceOverride(r.kcal);
    setOverrideEditing(false);
    setOverrideError(undefined);
  };
  const editOverride = () => {
    setOverrideText(maintenanceOverride ? String(maintenanceOverride) : '');
    setOverrideError(undefined);
    setOverrideEditing(true);
  };

  const go = (to: number) => {
    setStepError(undefined);
    setStep(to);
  };

  /** Validates the current step; moves on if it's fine. */
  const next = () => {
    if (step === 1) {
      const parsed = parseBodyForm(body, units);
      const errors = validateBody(parsed);
      setBodyErrors(errors);
      if (Object.keys(errors).length) return;
      set(parsed);
    }
    if (step === 3 && p.goal !== 'maintain') {
      if (!rateChoice) return setStepError('Pick how fast you want to go.');
      if (custom && 'error' in custom) {
        // A typed-but-unusable rate already shows the red box under the field; a blank one needs a nudge.
        return customRate.trim() === '' ? setStepError(custom.error) : undefined;
      }
    }
    if (step === 5 && p.mealsAtHall.length === 0) return setStepError('Pick at least one meal.');
    go(step + 1);
  };

  const finish = async () => {
    if (overrideEditing) return setStepError('Tap "Use my number" or "Cancel" first.');
    await save({ ...p, ratePctPerWeek: Number.isFinite(ratePct) ? ratePct : 0, maintenanceOverride });
  };

  const switchUnits = (to: Units) => {
    setBody(convertBodyForm(body, units, to));
    set({ units: to });
  };

  // ---------- steps ----------
  const steps: Record<number, { title: string; content: ReactNode }> = {
    0: {
      title: 'Hit your goals with dining hall food',
      content: (
        <View style={styles.gap}>
          <ThemedText themeColor="textSecondary">
            A few quick questions to work out your daily calories and protein. Then the app can tell you what to eat at
            each UIUC dining hall.
          </ThemedText>
          <Card>
            <ThemedText type="smallBold">Your answers stay on this phone</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              No account, nothing uploaded. You can change everything later in Profile.
            </ThemedText>
          </Card>
        </View>
      ),
    },
    1: {
      title: 'About you',
      content: (
        <View style={styles.gap}>
          <Chips<Units>
            options={[
              { value: 'imperial', label: 'lb · ft' },
              { value: 'metric', label: 'kg · cm' },
            ]}
            selected={[units]}
            onToggle={switchUnits}
          />
          <View>
            <Label>Sex (the calorie formula differs)</Label>
            <Chips
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
              selected={[p.sex]}
              onToggle={(v) => set({ sex: v })}
            />
          </View>
          <View>
            <Label>Age</Label>
            <Field value={body.age} onChangeText={(v) => setBody({ ...body, age: v })} suffix="years" keyboardType="number-pad" accessibilityLabel="Age in years" />
            <ErrorText>{bodyErrors.age}</ErrorText>
          </View>
          <View>
            <Label>Height</Label>
            {units === 'imperial' ? (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Field value={body.ft} onChangeText={(v) => setBody({ ...body, ft: v })} suffix="ft" keyboardType="number-pad" accessibilityLabel="Height, feet" />
                </View>
                <View style={styles.flex}>
                  <Field value={body.inches} onChangeText={(v) => setBody({ ...body, inches: v })} suffix="in" keyboardType="number-pad" accessibilityLabel="Height, inches" />
                </View>
              </View>
            ) : (
              <Field value={body.cm} onChangeText={(v) => setBody({ ...body, cm: v })} suffix="cm" accessibilityLabel="Height in centimeters" />
            )}
            <ErrorText>{bodyErrors.height}</ErrorText>
          </View>
          <View>
            <Label>Weight</Label>
            <Field value={body.weight} onChangeText={(v) => setBody({ ...body, weight: v })} suffix={units === 'imperial' ? 'lb' : 'kg'} accessibilityLabel="Weight" />
            <ErrorText>{bodyErrors.weight}</ErrorText>
          </View>
          <View>
            <Label>Body fat % (optional, makes the estimate more accurate)</Label>
            <Field value={body.bodyFat} onChangeText={(v) => setBody({ ...body, bodyFat: v })} suffix="%" placeholder="Leave blank if unsure" accessibilityLabel="Body fat percent" />
            <ErrorText>{bodyErrors.bodyFat}</ErrorText>
          </View>
        </View>
      ),
    },
    2: {
      title: 'How active are you?',
      content: (
        <View style={styles.gapSmall}>
          {(Object.keys(ACTIVITY) as Activity[]).map((a) => (
            <OptionCard key={a} title={ACTIVITY[a].label} detail={ACTIVITY[a].detail} selected={p.activity === a} onPress={() => set({ activity: a })} />
          ))}
        </View>
      ),
    },
    3: {
      title: "What's your goal?",
      content: (
        <View style={styles.gap}>
          <View style={styles.gapSmall}>
            {(
              [
                ['cut', 'Cut', 'Lose fat, keep muscle'],
                ['maintain', 'Maintain', 'Stay where you are'],
                ['bulk', 'Bulk', 'Build muscle, gain slowly'],
              ] as [Goal, string, string][]
            ).map(([g, title, detail]) => (
              <OptionCard
                key={g}
                title={title}
                detail={detail}
                selected={p.goal === g}
                onPress={() => {
                  set({ goal: g });
                  setRateChoice(g === 'maintain' ? '' : String(RATE_PRESETS[g][1]?.pct ?? RATE_PRESETS[g][0].pct));
                  setStepError(undefined);
                }}
              />
            ))}
          </View>
          {p.goal !== 'maintain' && (
            <View style={styles.gapSmall}>
              <Label>How fast?</Label>
              <Chips
                options={[
                  ...RATE_PRESETS[p.goal].map((r) => ({ value: String(r.pct), label: presetLabel(p.goal as 'cut' | 'bulk', r.pct, p.weightKg, units) })),
                  { value: 'custom', label: 'Custom' },
                ]}
                selected={[rateChoice]}
                onToggle={(v) => {
                  setRateChoice(v);
                  setStepError(undefined);
                }}
              />
              {rateChoice === 'custom' && (
                <Field
                  value={customRate}
                  onChangeText={(v) => {
                    setCustomRate(v);
                    setStepError(undefined);
                  }}
                  suffix={units === 'imperial' ? 'lb per week' : 'kg per week'}
                  placeholder="e.g. 1"
                  accessibilityLabel="Custom rate per week"
                />
              )}
              {rateBox && <MessageBox tone={rateBox.tone} title={rateBox.title} text={rateBox.text} />}
            </View>
          )}
        </View>
      ),
    },
    4: {
      title: 'What you eat',
      content: (
        <View style={styles.gap}>
          <View>
            <Label>Diet</Label>
            <Chips<Diet>
              options={[
                { value: 'none', label: 'Everything' },
                { value: 'vegetarian', label: 'Vegetarian' },
                { value: 'vegan', label: 'Vegan' },
                { value: 'jain', label: 'Jain' },
              ]}
              selected={[p.diet]}
              onToggle={(v) => set({ diet: v, avoidMeats: v === 'none' ? p.avoidMeats : [] })}
            />
          </View>
          {p.diet === 'none' && (
            <View>
              <Label>{"Meats I don't eat (optional)"}</Label>
              <Chips options={MEATS.map((m) => ({ value: m, label: cap(m) }))} selected={p.avoidMeats} onToggle={(v) => set({ avoidMeats: toggle(p.avoidMeats, v) })} />
            </View>
          )}
          <View>
            <Label>Halal / kosher (optional)</Label>
            <Chips
              options={[
                { value: 'halal', label: 'Halal' },
                { value: 'kosher', label: 'Kosher' },
              ]}
              selected={[...(p.halal ? ['halal'] : []), ...(p.kosher ? ['kosher'] : [])]}
              onToggle={(v) => set(v === 'halal' ? { halal: !p.halal } : { kosher: !p.kosher })}
            />
          </View>
          <View>
            <Label>Allergies (optional)</Label>
            <Chips options={ALLERGENS.map((a) => ({ value: a, label: a }))} selected={p.allergies} onToggle={(v) => set({ allergies: toggle(p.allergies, v) })} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {"Based on UIUC Dining's labels. For strict dietary, religious or allergy needs, always check with dining staff."}
          </ThemedText>
        </View>
      ),
    },
    5: {
      title: 'Which meals do you eat at a dining hall?',
      content: (
        <View style={styles.gap}>
          <ThemedText themeColor="textSecondary">Your targets get split across these meals.</ThemedText>
          <Chips<HallMeal>
            options={[
              { value: 'breakfast', label: 'Breakfast' },
              { value: 'lunch', label: 'Lunch' },
              { value: 'dinner', label: 'Dinner' },
            ]}
            selected={p.mealsAtHall}
            onToggle={(v) => {
              set({ mealsAtHall: toggle(p.mealsAtHall, v) });
              setStepError(undefined);
            }}
          />
        </View>
      ),
    },
    [RESULTS]: {
      title: 'Your daily targets',
      content: (
        <View style={styles.gap}>
          <ThemedText themeColor="textSecondary">{goalSummary({ ...p, ratePctPerWeek: ratePct }, targets)}</ThemedText>
          <Card style={styles.center}>
            <ThemedText style={styles.big}>{targets.calories.toLocaleString('en-US')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              kcal a day · maintenance {targets.maintenance.toLocaleString('en-US')}
            </ThemedText>
          </Card>
          <MacroTiles proteinG={targets.proteinG} carbsG={targets.carbsG} fatG={targets.fatG} />
          <View>
            <Label>How we got this</Label>
            <ThemedText type="small" themeColor="textSecondary">
              {targets.maintenanceIsOverride
                ? `You set maintenance to ${targets.maintenance.toLocaleString('en-US')} kcal.`
                : `Resting burn ${targets.bmr.toLocaleString('en-US')} kcal (${targets.formula}) × ${ACTIVITY[p.activity].label.toLowerCase()} ${ACTIVITY[p.activity].factor} = ${targets.maintenance.toLocaleString('en-US')} maintenance.`}
              {targets.dailyDelta !== 0 &&
                ` ${targets.dailyDelta < 0 ? 'Minus' : 'Plus'} ${Math.abs(targets.dailyDelta)} a day for your ${p.goal}.`}{' '}
              Protein is set from your body weight, fat is about a quarter of calories, carbs fill the rest.
            </ThemedText>
          </View>
          {overrideEditing ? (
            <Card>
              <Label>Your maintenance calories (what keeps your weight steady)</Label>
              <Field
                value={overrideText}
                onChangeText={(v) => {
                  setOverrideText(v);
                  setOverrideError(undefined);
                }}
                suffix="kcal a day"
                keyboardType="number-pad"
                accessibilityLabel="Maintenance calories"
              />
              <ErrorText>{overrideError}</ErrorText>
              <View style={styles.row}>
                <Button label="Cancel" variant="secondary" style={styles.flex} onPress={() => setOverrideEditing(false)} />
                <Button label="Use my number" style={styles.flex} onPress={applyOverride} />
              </View>
            </Card>
          ) : maintenanceOverride !== null ? (
            <Card>
              <ThemedText type="smallBold">Using your maintenance: {maintenanceOverride.toLocaleString('en-US')} kcal</ThemedText>
              <View style={styles.row}>
                <Button label="Change" variant="secondary" style={styles.flex} onPress={editOverride} />
                <Button label="Use the estimate" variant="secondary" style={styles.flex} onPress={() => setMaintenanceOverride(null)} />
              </View>
            </Card>
          ) : (
            <Button label="I know my maintenance" variant="secondary" onPress={editOverride} />
          )}
        </View>
      ),
    },
  };

  const current = steps[step];
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          {step < RESULTS && (
            <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
              <View style={[styles.fill, { width: `${((step + 1) / STEPS) * 100}%`, backgroundColor: theme.primary }]} />
            </View>
          )}
          <View style={styles.headerRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {step < RESULTS ? `Step ${step + 1} of ${STEPS}` : 'All set'}
            </ThemedText>
            {editing && <Button label="Cancel" variant="ghost" onPress={cancelEditing} style={styles.headerButton} />}
          </View>
          <ThemedText type="subtitle" style={styles.title}>
            {current.title}
          </ThemedText>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {current.content}
        </ScrollView>
        <View style={styles.footer}>
          <ErrorText>{stepError}</ErrorText>
          {step === RESULTS ? (
            <Button label="Looks good" onPress={finish} />
          ) : (
            <Button label={step === 0 ? "Let's go" : 'Next'} onPress={next} />
          )}
          {step > 0 && <Button label="Back" variant="ghost" onPress={() => go(step - 1)} />}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

type MessageTone = 'error' | 'warning' | 'note';

/** The boxed message under the rate: same shape for all three, color says how serious. */
function MessageBox({ tone, title, text }: { tone: MessageTone; title: string; text: string }) {
  const theme = useTheme();
  const look = {
    error: { bg: theme.dangerBg, border: theme.danger, title: 'danger', body: 'danger' },
    warning: { bg: theme.warningBg, border: theme.warningText, title: 'warningText', body: 'warningText' },
    note: { bg: theme.backgroundElement, border: theme.cardBorder, title: 'text', body: 'textSecondary' },
  }[tone] as { bg: string; border: string; title: ThemeColor; body: ThemeColor };
  return (
    <View style={[styles.message, { backgroundColor: look.bg, borderColor: look.border }]} accessibilityRole="alert">
      <ThemedText type="smallBold" themeColor={look.title}>
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor={look.body}>
        {text}
      </ThemedText>
    </View>
  );
}

export function MacroTiles({ proteinG, carbsG, fatG }: { proteinG: number; carbsG: number; fatG: number }) {
  const theme = useTheme();
  const tiles = [
    { label: 'protein', value: proteinG, bg: theme.proteinBg, text: 'proteinText' as const },
    { label: 'carbs', value: carbsG, bg: theme.carbsBg, text: 'carbsText' as const },
    { label: 'fat', value: fatG, bg: theme.fatBg, text: 'fatText' as const },
  ];
  return (
    <View style={styles.row}>
      {tiles.map((t) => (
        <View key={t.label} style={[styles.tile, { backgroundColor: t.bg }]}>
          <ThemedText type="smallBold" themeColor={t.text} style={styles.tileValue}>
            {t.value}g
          </ThemedText>
          <ThemedText type="small" themeColor={t.text}>
            {t.label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, gap: Spacing.two },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  headerButton: { paddingVertical: 4, paddingHorizontal: Spacing.two },
  title: { fontSize: 26, lineHeight: 32 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  body: { padding: Spacing.four, gap: Spacing.three },
  footer: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.three, gap: Spacing.one },
  gap: { gap: Spacing.three },
  gapSmall: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  center: { alignItems: 'center' },
  big: { fontSize: 40, lineHeight: 48, fontWeight: '600' },
  tile: { flex: 1, borderRadius: Radius.card, paddingVertical: Spacing.three, alignItems: 'center' },
  tileValue: { fontSize: 18, lineHeight: 24 },
  message: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: Spacing.three,
    gap: Spacing.one,
    marginTop: Spacing.two,
    marginBottom: Spacing.three,
  },
});
