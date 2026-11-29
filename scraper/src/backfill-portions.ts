/**
 * Re-applies the portion rules (src/portion.ts) to dishes ALREADY in Supabase.
 * Needed once after adding the rules, and again if the rules change.
 *   npm run backfill-portions            # dry run: shows what would change
 *   npm run backfill-portions -- --apply # writes the changes
 * Only touches 'ok' dishes, whose stored numbers are still the raw label.
 */
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, fromDishRow, type DishRow } from './db.js';
import { BATCH_GRAMS, BATCH_KCAL, toPortion } from './portion.js';

const ENV_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', '.env');
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const apply = process.argv.includes('--apply');
const db = connect();
if (!db) throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in scraper/.env');

const { data, error } = await db
  .from('dishes')
  .select('*')
  .eq('nutrition_status', 'ok')
  .or(`calories.gt.${BATCH_KCAL},serving_grams.gt.${BATCH_GRAMS}`);
if (error) throw new Error(error.message);

const rows = data as (DishRow & { id: number })[];
console.log(`${rows.length} batch-sized dishes found${apply ? '' : ' (dry run, add --apply to save)'}:`);
for (const row of rows) {
  const p = toPortion(row.name, fromDishRow(row));
  const n = p.nutrition;
  console.log(`  ${p.status.padEnd(9)} ${row.name} [${row.serving_size}] ${row.calories} kcal -> ${p.label ?? 'not usable'}: ${n.calories} kcal, ${n.protein} g P`);
  if (!apply) continue;
  const { error: e } = await db.from('dishes').update({
    nutrition_status: p.status, portion_label: p.label, portion_grams: p.grams, batch_grams: p.batchGrams,
    serving_grams: n.servingGrams, calories: n.calories, protein_g: n.protein, carbs_g: n.totalCarbs, fat_g: n.totalFat,
    saturated_fat_g: n.saturatedFat, trans_fat_g: n.transFat, fiber_g: n.fiber, sugars_g: n.sugars,
    cholesterol_mg: n.cholesterol, sodium_mg: n.sodium, updated_at: new Date().toISOString(),
  }).eq('id', row.id);
  if (e) throw new Error(`Updating ${row.name} failed: ${e.message}`);
}
if (apply) console.log('Saved.');
