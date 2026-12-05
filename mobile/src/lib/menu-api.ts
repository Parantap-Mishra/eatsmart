/** Reads a hall's menu for one date from Supabase (public, read-only). */
import { groupMenu, type HallId, type MealHours, type MenuRow, type Section } from './menu';
import { supabase, supabaseConfigError } from './supabase';

const DISH_COLUMNS = 'name, serving_size, traits, calories, protein_g, carbs_g, fat_g, nutrition_status, portion_label, meat_tags';

export async function fetchHallMenu(date: string, hallId: HallId): Promise<Section[]> {
  if (supabaseConfigError) throw new Error(supabaseConfigError);
  const [items, hours] = await Promise.all([
    supabase
      .from('menu_items')
      .select(`period, is_all_day, station, course, dishes (${DISH_COLUMNS})`)
      .eq('date', date)
      .eq('hall_id', hallId)
      .order('station')
      .limit(1000),
    supabase.from('meal_hours').select('meal, start_time, end_time').eq('date', date).eq('hall_id', hallId),
  ]);
  if (items.error) throw new Error(items.error.message);
  if (hours.error) throw new Error(hours.error.message);
  return groupMenu(items.data as unknown as MenuRow[], hours.data as MealHours[]);
}
