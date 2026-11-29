-- 0002: honest portions for batch-sized labels ("460 EA", "10# Case", whole pizza).
-- Paste into Supabase Dashboard > SQL Editor > Run (after 0001).
--
-- The nutrient columns (calories, protein_g, ...) always describe ONE portion:
--   ok         the label's own serving (almost every dish)
--   scaled     label had a count, so we divided by it. Exact.
--   estimated  we picked a reference portion (e.g. 1/8 pizza). Show "≈ … estimated".
--   suspect    batch-sized with no weight, so don't use the numbers.
-- batch_grams lets the app re-portion: nutrient * (new_grams / portion_grams).

alter table dishes
  add column nutrition_status text not null default 'ok'
    check (nutrition_status in ('ok', 'scaled', 'estimated', 'suspect')),
  add column portion_label text,   -- e.g. '≈ 1 slice (1/8 pizza)'; null when ok
  add column portion_grams numeric, -- grams the nutrient columns describe
  add column batch_grams numeric;   -- whole-batch weight; null when ok
