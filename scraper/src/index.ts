/**
 * Scrapes today's menu + nutrition for the 4 UIUC dining halls into
 * output/menu-YYYY-MM-DD.json.   Run: npm run scrape
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HALLS, HOURS_PAGE, NETNUTRITION_BASE } from './config.js';
import { PoliteSession } from './http.js';
import {
  MissingNutritionError, parseChildUnits, parseHours, parseLabel, parseMenuItems, parseMenuList, parsePanels,
  type HoursRow,
} from './parse.js';
import { connect, deleteOldMenus, loadKnownNutrition, saveDay } from './db.js';

/** Daily menus older than this are deleted (food logs, later, are kept forever). */
const KEEP_MENU_DAYS = 7;
import { dishKey, hallState, splitMeals } from './shape.js';
import { toPortion } from './portion.js';
import type { DayMenu, HallMenu, MenuItem, Nutrition } from './types.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_FILE = join(ROOT, 'cache', 'nutrition.json');
const ENV_FILE = join(ROOT, '.env'); // SUPABASE_URL + SUPABASE_SECRET_KEY (never committed)
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

function todayInChampaign(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
}

function loadCache(): Record<string, Nutrition> {
  return existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, 'utf8')) : {};
}

function saveJson(file: string, data: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2));
}

async function main() {
  const started = Date.now();
  // Optional date: `npm run scrape -- 2026-11-30` (menus are published ~3 weeks ahead).
  const date = process.argv[2] ?? todayInChampaign();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Date must look like 2026-11-30, got "${date}"`);
  const session = new PoliteSession();
  const cache = loadCache();
  const db = connect();
  if (db) {
    Object.assign(cache, await loadKnownNutrition(db)); // dishes already in Supabase need no label fetch
  } else if (process.env.CI) {
    // On GitHub Actions, missing secrets must fail loudly, not "succeed" with JSON only.
    throw new Error('SUPABASE_URL / SUPABASE_SECRET_KEY are not set. Add them as GitHub Actions secrets.');
  } else {
    console.log('(No SUPABASE_URL / SUPABASE_SECRET_KEY in scraper/.env: writing JSON only.)');
  }
  const portionNotes = new Map<string, string>(); // batch-sized labels we re-portioned
  let labelsFetched = 0;
  let labelsCached = 0;
  const nn = (path: string, form: Record<string, number>) =>
    session.postForm(`${NETNUTRITION_BASE}/${path}`, form).then(parsePanels);

  console.log(`Scraping UIUC dining for ${date} (1 request/sec)...`);

  let hours: HoursRow[] = [];
  try {
    hours = parseHours(await session.get(HOURS_PAGE), date);
  } catch (err) {
    console.warn(`  ! hours unavailable: ${(err as Error).message}`);
  }

  await session.get(NETNUTRITION_BASE); // starts the NetNutrition session (cookies)

  const halls: HallMenu[] = [];
  const closed: string[] = [];
  const broken: string[] = [];
  for (const hall of HALLS) {
    const menusByName = new Map<string, MenuItem[]>();
    const stations = parseChildUnits((await nn('Unit/SelectUnitFromUnitsList', { unitOid: hall.nnUnitOid })).childUnitsPanel ?? '');
    if (!stations.length) throw new Error(`No stations found for ${hall.name}. Did the site change?`);

    for (const station of stations) {
      const menus = parseMenuList((await nn('Unit/SelectUnitFromChildUnitsList', { unitOid: station.oid })).menuPanel ?? '', date);
      for (const { meal, menuOid } of menus) {
        const rows = parseMenuItems((await nn('Menu/SelectMenu', { menuOid })).itemPanel ?? '');
        for (const row of rows) {
          const key = dishKey(row.name, row.servingSize);
          let nutrition: Nutrition | null = cache[key] ?? null;
          if (nutrition) labelsCached++;
          else {
            try {
              const html = await session.postForm(`${NETNUTRITION_BASE}/NutritionDetail/ShowItemNutritionLabel`, { detailOid: row.detailOid, menuOid });
              nutrition = cache[key] = parseLabel(html);
              labelsFetched++;
            } catch (err) {
              if (err instanceof MissingNutritionError) console.log(`  - "${row.name}": ${err.message}`);
              else console.warn(`  ! no nutrition for "${row.name}": ${(err as Error).message}`);
            }
          }
          if (!menusByName.has(meal)) menusByName.set(meal, []);
          // The cache keeps the raw label; the portion is recomputed every run.
          const p = nutrition ? toPortion(row.name, nutrition) : null;
          if (p && p.status !== 'ok' && !portionNotes.has(key)) {
            portionNotes.set(key, `${p.status}: "${row.name}" [${nutrition!.servingSize}] -> ${p.label ?? 'not usable'}`);
          }
          menusByName.get(meal)!.push({
            name: row.name, station: station.name, course: row.course,
            servingSize: row.servingSize, traits: row.traits,
            nutrition: p?.nutrition ?? null,
            portion: p ? { status: p.status, label: p.label, grams: p.grams, batchGrams: p.batchGrams } : null,
          });
        }
      }
    }
    saveJson(CACHE_FILE, cache); // save progress after every hall

    const hallHours = hours.filter((h) => h.hoursId === hall.hoursId);
    const itemCount = [...menusByName.values()].reduce((n, list) => n + list.length, 0);
    const state = hallState(itemCount, hallHours);
    if (state === 'closed') {
      closed.push(hall.name);
      console.log(`  ${hall.name}: closed on ${date} (no hours, no menu)`);
      continue;
    }
    if (state === 'broken') {
      broken.push(hall.name);
      console.warn(`  ! ${hall.name}: UIUC lists hours for ${date} but we found no food. Did the site change?`);
      continue;
    }
    const { meals, allDay, usedFallback } = splitMeals(menusByName, hallHours);
    if (usedFallback) console.warn(`  ! no hours for ${hall.name}; guessed all-day items by station name`);
    halls.push({ id: hall.id, name: hall.name, meals, allDay });
    const items = [...meals, ...allDay].flatMap((m) => m.items);
    const withNutrition = items.filter((i) => i.nutrition).length;
    console.log(`  ${hall.name}: ${meals.map((m) => `${m.meal} ${m.items.length}`).join(', ') || 'no meals'}, all-day ${allDay.reduce((n, s) => n + s.items.length, 0)} (${withNutrition}/${items.length} with nutrition)`);
  }

  if (broken.length) {
    // Don't save: a broken scrape must not wipe a good day's menu.
    throw new Error(`Found no food at ${broken.join(', ')} even though UIUC lists hours for ${date}. Nothing was saved.`);
  }
  if (!hours.length && !halls.length) {
    throw new Error(`No food anywhere AND the hours page was unavailable, so we can't tell "closed" from "broken". Nothing was saved.`);
  }
  if (closed.length === HALLS.length) console.log(`\nAll dining halls are closed on ${date} (break/holiday). Saving an empty day.`);

  if (portionNotes.size) {
    console.log(`\nBatch-sized labels re-portioned (${portionNotes.size}):`);
    for (const note of portionNotes.values()) console.log(`  ${note}`);
  }

  const out: DayMenu = { date, scrapedAt: new Date().toISOString(), source: NETNUTRITION_BASE, halls };
  const file = join(ROOT, 'output', `menu-${date}.json`);
  saveJson(file, out);
  if (db) {
    const saved = await saveDay(db, out);
    console.log(`Saved to Supabase: ${saved.dishes} dishes, ${saved.menuItems} menu items, ${saved.hours} meal hours.`);
    const cleaned = await deleteOldMenus(db, date, KEEP_MENU_DAYS);
    console.log(`Cleanup: deleted ${cleaned.deleted} menu/hours rows dated before ${cleaned.cutoff}.`);
  }

  const secs = Math.round((Date.now() - started) / 1000);
  console.log(`\nDone in ${secs}s, ${session.requestCount} requests. Labels: ${labelsFetched} fetched, ${labelsCached} from cache.`);
  console.log(`Wrote ${file}`);
}

main().catch((err) => {
  console.error(`\nScrape failed: ${err.message}`);
  process.exit(1);
});
