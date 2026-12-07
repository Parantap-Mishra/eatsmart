# PLAN

## The app
**What it does:** Pulls the menus from every UIUC dining hall, knows the student's meal plan (swipes and dining dollars), works out their calorie and macro targets, and tells them what to eat and what to buy to hit those targets.

**How it works (user flow):**
1. **Make a profile.** The app asks questions to work out your base calories (maintenance / TDEE).
2. **Pick a goal:** bulk, cut or maintain. The app now knows your daily calorie, protein and macro targets.
3. **Every day:** it tells you which dining hall to go to, what to eat there, and roughly how much of each item.

**Why I want it:** College students eat whatever is in front of them, and anyone with fitness goals struggles to hit their protein and macros from dining hall food. It's a personal project to make my resume stand out, and it could become a startup later.

## Done
- 2026-11-10: Project set up: Expo app in `mobile/`, CLAUDE.md, PLAN.md, README, public GitHub repo.
- 2026-11-10: Researched UIUC menu data. Two sources found, both working (see "UIUC data sources" below).
- 2026-11-10: Scraper prototype (`scraper/`). `npm run scrape` writes today's menus for all 4 halls with nutrition to `output/menu-YYYY-MM-DD.json`. First run: 1,136 items, 1,135 with nutrition, 521 requests, ~9 min. Later runs reuse the cache. 16 parser tests.
- 2026-11-19: Scraper cleanup: each hall now has real `meals` (with hours) plus an `allDay` list (Salad Bar, Cereal, Deli & Bagel Bar...). Live run on 2026-11-19: ~4.5 min, 148 new labels, 951 from cache. 21 tests.
- 2026-11-19: Supabase set up (free plan, org "EatSmart", project "EatSmart"). Tables from `supabase/migrations/0001_menus.sql` (pasted into the SQL Editor). The scraper now saves each day to Supabase as well as JSON. First save: 4 halls, 418 dishes, 1,094 menu items, 12 meal hours, 2 min (all labels cached). 27 tests.
- 2026-11-19: Nightly GitHub Actions job (`.github/workflows/scrape.yml`): runs at 06:15 UTC (12:15 AM CST / 1:15 AM CDT) plus a manual "Run workflow" button. Runs tests, scrapes into Supabase, deletes menus older than 7 days. Secrets `SUPABASE_URL` + `SUPABASE_SECRET_KEY` set with `gh secret set -f scraper/.env`. First run: green in 2 min 10 s, 1,090 menu items. 30 tests.
- 2026-11-29: Batch-sized labels fixed (`scraper/src/portion.ts`, migration `0002_dish_portions.sql`). Each dish has `nutrition_status` ok / scaled / estimated / suspect, plus `portion_label`, `portion_grams` and `batch_grams`. `npm run backfill-portions [-- --apply]` re-checks stored dishes: 16 fixed, 0 dishes over 1,500 kcal left. The scraper also tells "closed" (break) from "broken", and takes an optional date (`npm run scrape -- 2026-11-30`). 47 tests.
- 2026-11-29: Nightly job moved to the evening (23:00 UTC = 5 PM CST / 6 PM CDT), scraping **today + tomorrow** by default. GitHub run: green in 2 min 14 s, 117 requests. Nov 29 was saved as closed (break), Nov 30 with 1,103 items. 48 tests.
- 2026-11-30: First app screen: **Menus** tab (Today/Tomorrow → hall → meal → dishes grouped by station, with portion, calories and macros, diet badges, meal hours, estimates labeled, allergy note). Reads Supabase with the publishable key (a write with it gets 401, as intended). Placeholder **Today** tab. Expo demo screens and web-only files removed. Logic in `mobile/src/lib/` with 17 vitest tests. Tried on my Android phone in Expo Go: works.
- 2026-11-30: Design pass: style **C · Warm** (cream + terracotta), picked from 3 mockups (Fresh / Gym dark / Warm). Light and dark mode follow the phone's setting. All colors, spacing and radii are tokens in `mobile/src/constants/theme.ts`. New `DishCard` with macro pills (protein = coral, carbs = amber, fat = blue, in both modes), terracotta chips and tabs, and a context header ("ISR · Lunch · 10:30 AM – 2:00 PM"). 19 tests. Checked on my phone: "looks real good".
- 2026-12-01: Dish card tweaks. Diet tags moved to the top right, macro-only pills, and a "serving · kcal" line under the name. UIUC pan/pie fractions cleaned up (`cleanServing`): "Slice (1/96) (57g)", "(1/10 of Pie) Slice (130g)", "1/12 Slice (110g)" all become "1 slice (…g)". Applied to every stored serving: 37 changed, real portions like "1/2 Cup" untouched. Estimates still say "≈ … · estimated". 23 tests.
- 2026-12-01: Ingredients + meat tags. The scraper saves each label's ingredient list (`dishes.ingredients`) and derives `meat_tags` (beef / pork / chicken / turkey / lamb / fish / shellfish, `scraper/src/meat.ts`). Migration `0003_dish_ingredients.sql`. One-time re-fetch: 560 labels, 754 requests, 12.8 min. On the Dec 1–2 menus, 384 of 386 dishes have ingredients. Hidden meat it catches: Hard Salami → beef + pork, Whole Grain Mustard Aïoli → pork (pancetta), Grillworks BBQ Sauce → fish (anchovy in Worcestershire), Tuscan Soup → pork + chicken. Vegetarian Sausage Patties and Hamburger Bun → none. 59 scraper tests.
- 2026-12-04: Meat on dish cards: a muted "Beef · Pork" label in the top right after the diet tags (`meatLabel`, from `dishes.meat_tags`). The bottom note now covers meat: "Nutrition, meat and allergen info comes from UIUC Dining labels. For strict dietary, religious or allergy needs, check with dining staff." 25 app tests. Checked on my phone: looks right.
- 2026-12-06: Profile + targets.
  - **6-step onboarding** on first launch: welcome, about you (lb·ft / kg·cm switch that converts what's typed), activity, goal + rate, what you eat (diet, meats I don't eat, halal/kosher, allergies), meals at a hall.
  - **Targets screen** shows the math ("How we got this") plus "I know my maintenance" with explicit Use my number / Change / Use the estimate.
  - **Profile tab:** targets, details, Edit profile, Appearance (System / Light / Dark), Units, Start over.
  - Saved on the phone with `expo-sqlite/kv-store`, shared app-wide through a React context (`hooks/profile-context.tsx`).
  - Math in `lib/targets.ts`, input parsing in `lib/onboarding-form.ts`. 54 app tests, including the mockup example: 2,130 kcal · 154 g protein · 246 g carbs · 59 g fat.
  - Tried on my phone: works.

## UIUC data sources
**1. Menus + hours: `web.housing.illinois.edu/diningmenus`** (UIUC's own site, JSON API)
- `POST https://web.housing.illinois.edu/DiningMenus/api/DiningMenu/GetOption/` with JSON `{"DiningOptionID": 3, "mealDate": "2026-11-10"}`, which returns a JSON array of menu items.
- Item fields: `FormalName`, `Meal` (Breakfast/Lunch/Dinner/Light Lunch/Kosher...), `ServingUnit` (station, e.g. Grillworks), `Course`, `Traits` (allergens + Vegan/Vegetarian/Halal, comma-separated), `ItemID`.
- Hall IDs: Ikenberry 1, PAR 2, ISR 3, Lincoln/Allen 5. Retail: Corner Cafe 6, 57 North 7, Caffeinator 9, Urbana South Market 14, TerraByte 18, InfiniTEA 30, Food Truck 31/32, Everybody Eats 35/36.
- Hours: an HTML table `#sTable` in the page itself (hall ID, date, meal, start and end times).
- **No calories or macros here.**

**2. Nutrition: CBORD NetNutrition at `eatsmart.housing.illinois.edu/NetNutrition/46`** (HTML, session-based)
- Full label per item: serving size, calories, fat, sat fat, carbs, fiber, sugar, protein, sodium, ingredients, allergens.
- Flow (server keeps state in the `CBORD.netnutrition2` cookie): GET home, then POST `Unit/SelectUnitFromUnitsList` `{unitOid}` (hall), then `Unit/SelectUnitFromChildUnitsList` (station), then `Menu/SelectMenu` `{menuOid}` (date + meal), and the rows hold `detailOid`s. Then POST `NutritionDetail/ShowItemNutritionLabel` `{detailOid, menuOid}`, which returns HTML to parse.
- Unit IDs: Ike 1, ISR 11, PAR 22, LAR 29 (each has child units per station, e.g. ISR Grillworks 15).
- Menus are published about 3 weeks ahead.
- HTTP only (no HTTPS). No robots.txt on either host.

**What we actually use (2026-11-10):** NetNutrition (source 2) for everything: halls, stations, meals, items, allergen and diet tags, serving sizes and nutrition. The UIUC page (source 1) is used only for the hours table. Source 1's menu API returns an empty response to non-browser clients, and we don't fake a browser (see Decisions). Nutrition labels are cached by item name + serving size, so repeat items cost no requests.

## Next
1. App: personal Menus. Use the saved restrictions on the Menus screen:
   - Dishes that clash are dimmed (or hidden, behind a "Show all" switch), with a clear reason on the card, e.g. "Contains beef" for "no beef", "Contains milk" for a milk allergy, "Not vegetarian".
   - Inputs: `meat_tags` (meats), UIUC traits (allergens, Vegetarian/Vegan/Halal/Kosher/Jain).
   - Halal/kosher: only UIUC's own Halal/Kosher tags count as halal/kosher. Decide how strict "no non-halal meat" should be.
   - Clash logic as pure functions with unit tests (the recommender reuses them).
2. App: daily recommender, split per meal ("Lunch at ISR: 1.5 servings grilled chicken, 1 cup rice, ~45g protein"). Picks the open hall that best hits the targets. If several are close, show them as options to choose from. Portions in servings, not grams. Respects dietary restrictions. Prefers exactly-labeled dishes over `estimated` ones when close, and never uses `suspect`. Users can change an estimated portion ("this pizza is cut into 10"): nutrition = per-gram density × new grams, saved per user. Unit tests.
3. App: enter meal plan by hand (swipes and dining dollars left), then budget-aware suggestions.
4. Later: "I'm at this hall no matter what, what do I eat?" mode. The user picks the hall and the app gives the best meal there.
5. Later: off-plan logging. The user logs what they actually ate when they didn't follow the plan, and it counts toward the day's calories and macros (the remaining meals adjust).
6. Later: learn real maintenance over time from "I ate this" logs plus weekly weigh-ins, like MacroFactor.
7. Later: health guardrails (calorie floor, no extreme deficits, no shame-based wording).
8. Later: pick the final app name, then rename the app, repo and store listing. EatSmart is a placeholder, and UIUC's own nutrition site is already called "EatSmart", so we can't keep it.
9. Later: legal considerations. It's a health-related app, so think about protection if the advice or data is wrong (e.g. bad nutrition numbers, allergy mistakes). Exactly what to add is still to be decided.

## Decisions
- 2026-11-10: **Expo (React Native + TypeScript)** for the app. One codebase for Android and iOS, I can test on my Android phone with Expo Go, and EAS can build for both stores without a Mac. *Alternatives:* Flutter (would mean learning Dart), native Kotlin and Swift (two codebases).
- 2026-11-10: **Supabase** planned as the backend. Hosted Postgres with sign-in built in and a free tier. *Alternatives:* Firebase (NoSQL, worse fit for structured nutrition data), a custom Node server (more to maintain).
- 2026-11-10: **Scrape on a schedule, not from the app.** A daily GitHub Actions job writes to the database. Keeps load on UIUC servers low and the app fast. *Alternative:* the app scrapes directly (slow, fragile, impolite).
- 2026-11-10: **How targets are calculated**, based on how MacroFactor and Carbon do it, plus protein research:
  - BMR: Mifflin-St Jeor by default, Katch-McArdle when body fat % is given (uses lean mass, like Carbon).
  - TDEE = BMR × activity multiplier (about 1.2 for sedentary up to 1.9 for very active).
  - Goal: cut / maintain / bulk, plus a weekly rate. Calories = TDEE ± (rate × ~3500 kcal/lb ÷ 7). Defaults: cut ~0.5–1% of body weight per week, bulk ~0.25–0.5% per week.
  - Protein ~1.6–2.2 g/kg (higher end when cutting). Fat ~25–30% of calories (minimum ~0.25 g/lb). Carbs fill the rest.
  - *Alternatives:* fixed macro ratios (ignore body weight), Harris-Benedict (older, less accurate).
- 2026-11-10: **Monorepo layout:** `mobile/` now, `scraper/` later, in one repo.
- 2026-11-10: **UIUC only** for v1. Meal plan entered by hand (no public API for meal plan balances).
- 2026-11-10: **Public repo** on GitHub, commits use the GitHub noreply email.
- 2026-11-10: **Scraper in TypeScript** (Node + cheerio, tsx, vitest). Same language as the app, so types can be shared later. *Alternative:* Python (requests + BeautifulSoup), which would add a second toolchain.
- 2026-11-10: **Scraper identifies itself honestly** (`EatSmartScraper/0.1` User-Agent with the repo link), waits 1s between requests, and is cached. It never spoofs a browser. If a source blocks non-browser clients, we treat that as "not allowed" and use a different source. *Alternative:* faking a browser User-Agent (works, but it's evading their filter).
- 2026-11-19: **Real meals vs all-day items:** a menu is a real meal only if UIUC's hours table lists it for that hall. Everything else (Salad Bar, Cereal, Deli & Bagel Bar, Beverages, Ice Cream, Waffle Bar, Condiments, all from the "Build Your Own" station) goes in the hall's `allDay` list. If the hours page is down, fall back to the station name and warn. *Alternative:* station name only (breaks if UIUC renames it).
- 2026-11-19: **How the app will use all-day items:** they're candidates at every meal while the hall is open, mixed in with that meal's hot food. They're often the best protein fillers (salad bar chicken, deli turkey, milk, Greek yogurt). Rules for the recommender: condiments only as add-ons (counted, never the point of a suggestion); cap servings so it never says "eat 4 bowls of cereal"; prefer the meal's hot food when it's close.
- 2026-11-19: **Database schema:**
  - `dishes`: each item at one serving size, nutrition stored once. Keyed by normalized "name|serving size", the same key as the scraper cache.
  - `menu_items`: date + hall + period + station → dish, with `is_all_day` set for the Build Your Own sections.
  - Also `halls` and `meal_hours`.
  - Each scrape replaces that date's menu and hours, so reruns don't duplicate. Dishes are upserted.
  - The scraper seeds its cache from `dishes`, so GitHub Actions needs no local cache file.
  - *Alternative:* one big table per day (duplicates nutrition thousands of times).
- 2026-11-19: **Security model:** RLS is on for every table, with "public read" policies and explicit `grant select` to anon/authenticated. Only the scraper writes, using the secret key (`sb_secret_...`, in `scraper/.env`, gitignored). The app will use the publishable key (`sb_publishable_...`). Project settings: Data API on, "grant API access automatically" off (no table gets exposed by accident), "RLS on new tables automatically" on.
- 2026-11-19: **Data retention:**
  - Daily menus (`menu_items`, `meal_hours`) are kept 7 days, then deleted.
  - Dishes are never deleted, since they're shared across days and future logs point to them.
  - Users' food logs are kept forever, so people can see how their eating habits changed.
  - Logs must be self-contained: dish ID + servings + a copy of the calories and macros at the time eaten. They never point at `menu_items`, so deleting old menus can't break history.
  - *Alternative:* keep 60 days or everything. Storage isn't the issue (~150 KB/day), but nothing needs menus older than a week once logs are self-contained.
- 2026-12-06: **Profile lives on the phone, no sign-in yet** (`expo-sqlite/kv-store`, Expo's recommended AsyncStorage replacement). Stored in metric; the lb·ft / kg·cm choice only changes display. Sign-in (Supabase Auth) comes with logging, which needs sync. *Alternative:* accounts from day one (more friction before users see any value).
- 2026-12-06: **Goal rate = presets + custom, with messages, not blocks.**
  - Presets: cut Gentle 0.5% / Standard 0.75% / Fast 1%, bulk Lean 0.25% / Standard 0.5% of body weight per week, shown in the user's lb or kg.
  - Custom shows a box with the user's rate and the recommended range in their units: gray "Slower than recommended" (fine), amber "Faster than recommended" (a downside), both allowed.
  - A hard stop only above 2%/week (red "Pick a slower rate"): almost certainly a typo or an unrealistic plan.
  - Calorie floors belong to the later health-guardrails item.
- 2026-12-06: **Onboarding/Profile replace the tabs at the root** (no profile, or "Edit profile", shows onboarding). Simpler than a separate route with SDK 58 native tabs, which only show declared screens.
- 2026-12-01: **Meat tags from ingredients + name + UIUC tags**, because UIUC never tags beef, chicken, turkey or lamb.
  - **Errs on the side of tagging:** a missed "contains beef" breaks a dietary restriction, a wrong one is only annoying. Stocks and broths count (beef stock = beef).
  - **One override:** UIUC's Vegetarian/Vegan tag means no meat, and plant-based names ("Beyond Burger", "Plant-Based Chicken Nuggets") are ignored.
  - **Raw ingredients are stored**, so tags can be recalculated if a rule changes, without re-scraping.
  - *Alternative:* name keywords only (misses Hard Salami, pancetta in aïoli, anchovy in BBQ sauce).
- 2026-11-30: **Visual style "Warm"** (cream #FFF8F1, terracotta #C2502E, warm dark #17100D) over "Fresh" (green health app) and "Gym dark". Light and dark both follow the system setting. Design tokens live in one file, and screens never hard-code colors. Avoided UIUC orange/blue on purpose: with a name close to UIUC's own "EatSmart" site, school colors would look official (impersonation risk).
- 2026-11-29 (replaces the 06:15 UTC plan): **Nightly scrape on GitHub Actions in the evening, for today + tomorrow.** It runs at 23:00 UTC because GitHub can start scheduled jobs 8–12 h late.
  - **Tomorrow** is the main job: it's ready before 7 AM breakfast even when the run is 12 h late.
  - **Today** is insurance: if a late run crosses midnight, its "tomorrow" skips a day, and "today" is exactly that day. When the run is on time, it also catches same-day menu changes.
  - One menu-list request per station covers both dates, so it costs ~1.6× the requests, not 2×.
  - Each date is checked and saved on its own.
  - *Alternative:* tomorrow only (~40% fewer requests, but a very late run leaves a day with no menu). Drop "today" first if UIUC ever asks us to scrape less.
- 2026-11-19: **Nightly scrape on GitHub Actions.** Tests run first, so broken parsing never writes to the database. It fails loudly if the secrets are missing. Note: GitHub pauses schedules in public repos after 60 days without commits, so re-enable it in the Actions tab if that happens. *Alternatives:* Supabase cron + Edge Function (would mean porting the scraper to Deno), a cron job on my PC (has to be on).
- 2026-11-29: **Batch-sized labels get honest portions, not dropped** (the user's idea: estimate a sensible portion, label it clearly, and let users adjust it). A label's per-gram numbers are exact, and only the portion is missing. Rules, in order, applied only when a "serving" is over 1,500 kcal or 1 kg:
  - a count ("460 EA") → divide, `scaled`
  - a pack of single servings ("40/4oz") → 1 unit, `scaled`
  - packs of whole cakes or pies → 1/8 of one, `estimated`
  - whole pizza → 1/8, `estimated`
  - meatballs → 3 (85 g), `estimated`
  - cheese slices → 1 oz, `estimated`
  - sauces → 2 Tbsp (30 g), `estimated`
  - meat → 85 g (3 oz), `estimated`
  - anything else → 140 g, `estimated`
  - no weight at all → `suspect`

  The scraper cache keeps the RAW label and recalculates portions every run, so changing a rule fixes old data. Run `backfill-portions` for dishes not on the current menu. *Alternative:* never suggest these dishes (wastes good food).
- 2026-11-29: **Closed vs broken:** a hall with no hours AND no food is closed (success). A hall with hours but no food fails the run, and nothing is saved, so a broken scrape can't wipe a good day.
- 2026-11-19: **Migrations are SQL files in `supabase/migrations/`**, pasted into the SQL Editor by hand. *Alternative:* Supabase CLI `db push` (~50 MB install). Revisit when there are many migrations.
- 2026-11-10: **Parsers are pure functions tested against saved real responses** (`scraper/test/fixtures/`). If UIUC changes a page, they throw `SiteChangedError` instead of silently returning nothing.

## Problems
- 2026-12-06: "I know my maintenance" seemed broken. **Why:** a design bug. The only button, "Use the estimate instead", threw away the typed number, and the number applied silently and only within 1,000–6,000. **Fix:** an explicit "Use my number" (with a clear error for typos like 250 or 25000), then "Using your maintenance: … · Change · Use the estimate".
- 2026-12-06: The too-fast rate error stayed on screen after typing a valid number. **Why:** it was set when tapping Next and never cleared on typing. **Fix:** the box under the field is derived from what's typed, so it updates live. Same box style for all three messages (gray / amber / red).
- 2026-12-01: "Cream Cheese Brownie" still showed "Slice (1/96) (57g)" after the first fraction fix. **Why:** I'd only searched for servings *starting* with "1/" (found 4), but UIUC also writes "Slice (1/96)", "Bar (1/96)" and "(1/10 of Pie) Slice": 37 in total. **Fix:** the rule now matches the meaning (a slice/bar/piece word + a 1/8-or-smaller fraction anywhere in the text), and I checked it against every stored serving, with none left.
- 2026-11-30: `npx expo start` failed in PowerShell: "npx.ps1 cannot be loaded because running scripts is disabled". **Why:** Windows' execution policy blocks `.ps1` scripts, and `npx` defaults to its `.ps1` shim. **Fix:** use `npx.cmd` / `npm.cmd` in PowerShell. The security setting is left as is.
- 2026-11-10: NetNutrition returned a "Start-up Error" page to the scraper. **Why:** its old ASP.NET code crashes without an `Accept-Language` header, and it sets the session cookie on a redirect, which `fetch` drops. **Fix:** always send `Accept-Language`, and follow redirects by hand while keeping cookies (`scraper/src/http.ts`).
- 2026-11-10: UIUC's menu JSON API (source 1) returns an empty 200 unless the User-Agent looks like a browser. **Why:** it filters out non-browser clients. **Fix:** we don't spoof. NetNutrition has the same menus, so we use it as the only menu source.
- 2026-11-10: A few items (1–3 a day, e.g. "Danish Assorted Alpha 2oz", "Ramen Soup Bar") have a nutrition label with no calories. **Why:** missing data on UIUC's side. **Fix:** saved with `nutrition: null`. On 2026-11-19 these got their own `MissingNutritionError`, so the log no longer says "site format changed?" for them. That warning is now only for real page changes.
- 2026-11-19: The scraper got 404 "Invalid path specified in request URL" from Supabase. **Why:** `SUPABASE_URL` was set to the "API URL" (`…supabase.co/rest/v1/`), and supabase-js adds `/rest/v1` again. **Fix:** `connect()` keeps only the URL origin, so both forms work.
- 2026-11-19: Some UIUC dishes list nutrition for a whole batch (tortillas "460 EA" = 50,950 kcal, a whole pizza). **Why:** UIUC data entry. **Fix (2026-11-29):** `portion.ts` + backfill. It was 16 dishes, not the 3 I first counted: I'd only checked the first day's data.
- 2026-11-29: Nightly runs from 11-22 to 11-29 saved 0 items. **Why:** UIUC Fall Break, when all 4 halls were closed (only retail had hours). Not a bug, but the log couldn't tell "closed" from "broken". **Fix:** `hallState()` checks the hours table, as above.
- 2026-11-29: The nightly job runs 8–12 hours late (scheduled 06:15 UTC, started ~14:30–18:10 UTC). **Why:** GitHub's scheduled runs are best-effort, and delays can be hours, not the 5–30 min I first claimed. **Fix (2026-11-29):** run in the evening and scrape today + tomorrow (see Decisions).
- 2026-11-10: `tsc --noEmit` fails on the fresh Expo template (CSS module and `global.css` types missing, a ref type error in `app-tabs.web.tsx`). **Why:** the CSS typings come from `expo-env.d.ts`, which is only generated on the first `expo start`, and the ref error is an upstream template issue in a web-only file. **Fix:** open. Re-check after the first `expo start`, and the starter screens get replaced with real ones anyway.
