/**
 * Scrapes menus + nutrition for the 4 UIUC dining halls into Supabase (and
 * output/menu-YYYY-MM-DD.json).
 *   npm run scrape                 # today AND tomorrow (the nightly default)
 *   npm run scrape -- 2026-11-30   # specific date(s)
 * Tomorrow is the point: the nightly job runs in the evening (GitHub can start
 * it hours late), so tomorrow's menu is ready before breakfast. Today is a
 * refresh, and covers a run that starts after midnight.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HALLS, HOURS_PAGE, NETNUTRITION_BASE } from './config.js';
import { connect, deleteOldMenus, loadKnownNutrition, saveDay } from './db.js';
import { PoliteSession } from './http.js';
import {
  MissingNutritionError, parseChildUnits, parseHours, parseLabel, parseMenuItems, parseMenuList, parsePanels,
} from './parse.js';
import { toPortion } from './portion.js';
import { addDays, dishKey, hallState, splitMeals } from './shape.js';
import type { DayMenu, HallMenu, MenuItem, Nutrition } from './types.js';

/** Daily menus older than this are deleted (food logs, later, are kept forever). */
const KEEP_MENU_DAYS = 7;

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
  const today = todayInChampaign();
  const dates = process.argv.length > 2 ? process.argv.slice(2) : [today, addDays(today, 1)];
  for (const d of dates) if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error(`Dates must look like 2026-11-30, got "${d}"`);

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

  console.log(`Scraping UIUC dining for ${dates.join(' + ')} (1 request/sec)...`);

  let hoursPage: string | null = null;
  try {
    hoursPage = await session.get(HOURS_PAGE);
  } catch (err) {
    console.warn(`  ! hours unavailable: ${(err as Error).message}`);
  }
  const hoursFor = (date: string) => (hoursPage ? parseHours(hoursPage, date) : []);

  await session.get(NETNUTRITION_BASE); // starts the NetNutrition session (cookies)

  // menus[date][hallId] = meal/section name -> items
  const menus = new Map(dates.map((d) => [d, new Map<string, Map<string, MenuItem[]>>()]));

  async function readItems(menuOid: number, stationName: string, into: Map<string, MenuItem[]>, meal: string) {
    const rows = parseMenuItems((await nn('Menu/SelectMenu', { menuOid })).itemPanel ?? '');
    for (const row of rows) {
      const key = dishKey(row.name, row.servingSize);
      // Cached labels from before we saved ingredients get re-fetched once.
      let nutrition: Nutrition | null = cache[key]?.ingredients !== undefined ? cache[key] : null;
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
      // The cache keeps the raw label; the portion is recomputed every run.
      const p = nutrition ? toPortion(row.name, nutrition) : null;
      if (p && p.status !== 'ok' && !portionNotes.has(key)) {
        portionNotes.set(key, `${p.status}: "${row.name}" [${nutrition!.servingSize}] -> ${p.label ?? 'not usable'}`);
      }
      if (!into.has(meal)) into.set(meal, []);
      into.get(meal)!.push({
        name: row.name, station: stationName, course: row.course,
        servingSize: row.servingSize, traits: row.traits,
        nutrition: p?.nutrition ?? null,
        portion: p ? { status: p.status, label: p.label, grams: p.grams, batchGrams: p.batchGrams } : null,
      });
    }
  }

  for (const hall of HALLS) {
    for (const d of dates) menus.get(d)!.set(hall.id, new Map());
    const stations = parseChildUnits((await nn('Unit/SelectUnitFromUnitsList', { unitOid: hall.nnUnitOid })).childUnitsPanel ?? '');
    if (!stations.length) throw new Error(`No stations found for ${hall.name}. Did the site change?`);
    for (const station of stations) {
      // One menu-list request covers every date.
      const list = (await nn('Unit/SelectUnitFromChildUnitsList', { unitOid: station.oid })).menuPanel ?? '';
      for (const d of dates) {
        for (const { meal, menuOid } of parseMenuList(list, d)) {
          await readItems(menuOid, station.name, menus.get(d)!.get(hall.id)!, meal);
        }
      }
    }
    saveJson(CACHE_FILE, cache); // save progress after every hall
  }

  if (portionNotes.size) {
    console.log(`\nBatch-sized labels re-portioned (${portionNotes.size}):`);
    for (const note of portionNotes.values()) console.log(`  ${note}`);
  }

  // Each date is checked and saved on its own: one bad date doesn't block the other.
  const failures: string[] = [];
  for (const date of dates) {
    console.log(`\n${date}:`);
    const hours = hoursFor(date);
    const halls: HallMenu[] = [];
    const broken: string[] = [];
    for (const hall of HALLS) {
      const byMeal = menus.get(date)!.get(hall.id)!;
      const hallHours = hours.filter((h) => h.hoursId === hall.hoursId);
      const itemCount = [...byMeal.values()].reduce((n, list) => n + list.length, 0);
      const state = hallState(itemCount, hallHours);
      if (state === 'closed') {
        console.log(`  ${hall.name}: closed (no hours, no menu)`);
        continue;
      }
      if (state === 'broken') {
        broken.push(hall.name);
        console.warn(`  ! ${hall.name}: UIUC lists hours but we found no food. Did the site change?`);
        continue;
      }
      const { meals, allDay, usedFallback } = splitMeals(byMeal, hallHours);
      if (usedFallback) console.warn(`  ! no hours for ${hall.name}; guessed all-day items by station name`);
      halls.push({ id: hall.id, name: hall.name, meals, allDay });
      const items = [...meals, ...allDay].flatMap((m) => m.items);
      const withNutrition = items.filter((i) => i.nutrition).length;
      console.log(`  ${hall.name}: ${meals.map((m) => `${m.meal} ${m.items.length}`).join(', ') || 'no meals'}, all-day ${allDay.reduce((n, s) => n + s.items.length, 0)} (${withNutrition}/${items.length} with nutrition)`);
    }

    // Never save a broken day: it must not wipe a good menu.
    if (broken.length) {
      failures.push(`${date}: no food at ${broken.join(', ')} even though UIUC lists hours`);
      continue;
    }
    if (!hoursPage && !halls.length) {
      failures.push(`${date}: no food anywhere and the hours page was unavailable (can't tell closed from broken)`);
      continue;
    }
    if (!halls.length) console.log('  All dining halls closed (break/holiday). Saving an empty day.');

    const out: DayMenu = { date, scrapedAt: new Date().toISOString(), source: NETNUTRITION_BASE, halls };
    saveJson(join(ROOT, 'output', `menu-${date}.json`), out);
    if (db) {
      const saved = await saveDay(db, out);
      console.log(`  Saved to Supabase: ${saved.dishes} dishes, ${saved.menuItems} menu items, ${saved.hours} meal hours.`);
    }
  }

  if (db) {
    const cleaned = await deleteOldMenus(db, today, KEEP_MENU_DAYS);
    console.log(`\nCleanup: deleted ${cleaned.deleted} menu/hours rows dated before ${cleaned.cutoff}.`);
  }

  const secs = Math.round((Date.now() - started) / 1000);
  console.log(`Done in ${secs}s, ${session.requestCount} requests. Labels: ${labelsFetched} fetched, ${labelsCached} from cache.`);
  if (failures.length) throw new Error(`Not saved:\n  ${failures.join('\n  ')}`);
}

main().catch((err) => {
  console.error(`\nScrape failed: ${err.message}`);
  process.exit(1);
});
