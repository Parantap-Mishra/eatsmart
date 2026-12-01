-- 0003: ingredients + meat tags, for "I eat meat but no beef/pork/..." filters.
-- Paste into Supabase Dashboard > SQL Editor > Run (after 0002).
--
-- UIUC only tags Pork / Fish / Shellfish, never beef, chicken, turkey or lamb,
-- so the scraper reads the label's ingredient list and derives meat_tags
-- (see scraper/src/meat.ts). ingredients is kept raw so tags can be
-- recomputed if the rules change, without re-scraping UIUC.
--   ingredients null = not fetched yet; '' = the label lists none.

alter table dishes
  add column ingredients text,
  add column meat_tags text[] not null default '{}'
    check (meat_tags <@ array['beef', 'pork', 'chicken', 'turkey', 'lamb', 'fish', 'shellfish']::text[]);
