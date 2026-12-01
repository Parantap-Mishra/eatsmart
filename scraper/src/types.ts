/** Nutrition for one serving, as printed on the NetNutrition label. null = "NA" on the label. */
export interface Nutrition {
  servingSize: string; // e.g. "Patty (91g)"
  servingGrams: number | null;
  calories: number | null;
  protein: number | null; // g
  totalCarbs: number | null; // g
  totalFat: number | null; // g
  saturatedFat: number | null; // g
  transFat: number | null; // g
  fiber: number | null; // g
  sugars: number | null; // g
  cholesterol: number | null; // mg
  sodium: number | null; // mg
  /** Label's ingredient list. '' = label lists none; undefined = cached before we saved ingredients (re-fetch). */
  ingredients?: string;
}

export interface MenuItem {
  name: string;
  station: string;
  course: string; // e.g. "Entrees", "Starches"
  servingSize: string; // as listed on the menu row, e.g. "1/2 Cup"
  traits: string[]; // allergens + diet tags, e.g. ["Soy", "Vegan"]
  nutrition: Nutrition | null; // for ONE portion (see portion)
  portion: PortionInfo | null; // null when there's no nutrition
}

/** How the portion was decided. See src/portion.ts. */
export interface PortionInfo {
  status: 'ok' | 'scaled' | 'estimated' | 'suspect';
  label: string | null; // "≈ 1 slice (1/8 pizza)"
  grams: number | null;
  batchGrams: number | null;
}

export interface MealPeriod {
  meal: string; // "Breakfast" | "Lunch" | "Dinner" | ...
  start: string | null; // "7:00" (24h, America/Chicago)
  end: string | null;
  items: MenuItem[];
}

/** Items served whenever the hall is open (Salad Bar, Cereal, Deli & Bagel Bar...). */
export interface AllDaySection {
  section: string;
  items: MenuItem[];
}

export interface HallMenu {
  id: string; // our slug, e.g. "isr"
  name: string;
  meals: MealPeriod[]; // real meal periods, each with hours
  allDay: AllDaySection[];
}

export interface DayMenu {
  date: string; // YYYY-MM-DD
  scrapedAt: string; // ISO timestamp
  source: string;
  halls: HallMenu[];
}
