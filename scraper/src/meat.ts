/**
 * Which meats a dish contains, for "I eat meat but no beef/pork/..." filters.
 * UIUC only tags Pork, Fish and Shellfish (never beef, chicken, turkey or
 * lamb), so we read the ingredient list and the name too.
 *
 * Safety direction: for a dietary restriction, a false "contains beef" is
 * annoying, but a missed one is a real problem. So any signal (ingredients,
 * name or UIUC tag) adds the tag. The one override: if UIUC marks a dish
 * Vegetarian or Vegan, it has no meat ("Plant-Based Chicken Nuggets").
 */
export const MEATS = ['beef', 'pork', 'chicken', 'turkey', 'lamb', 'fish', 'shellfish'] as const;
export type Meat = (typeof MEATS)[number];

const WORDS: Record<Meat, RegExp> = {
  beef: /\b(beef|veal|brisket|steak|sirloin|ribeye|pastrami|corned beef|bresaola)\b/i,
  pork: /\b(pork|bacon|ham|hams|prosciutto|pancetta|lard|chorizo|pepperoni|salami|capicola|carnitas|pulled pork)\b/i,
  chicken: /\b(chicken|chickens)\b/i,
  turkey: /\bturkey\b/i,
  lamb: /\b(lamb|mutton|gyro)\b/i,
  fish: /\b(fish|salmon|tuna|cod|tilapia|pollock|haddock|catfish|trout|anchov(y|ies)|sardines?|swai|mahi|halibut|swordfish)\b/i,
  shellfish: /\b(shrimp|prawns?|crab|lobster|clams?|mussels?|oysters?|scallops?|crawfish|crayfish)\b/i,
};

/** UIUC's own tags that map straight to a meat. */
const TRAIT_TO_MEAT: Record<string, Meat> = { Pork: 'pork', Fish: 'fish', Shellfish: 'shellfish' };

/** Phrases that look like meat words but aren't meat. */
const NOT_MEAT = /\b(plant[- ]based|meatless|vegan|veggie|impossible|beyond)\s+(\w+\s+)?(beef|chicken|pork|sausage|burger|nuggets?|bacon|turkey)\b|\bchicken[- ]?of[- ]the[- ]woods\b|\bfish sauce substitute\b/gi;

export function meatTags(name: string, ingredients: string | null | undefined, traits: string[]): Meat[] {
  if (traits.includes('Vegetarian') || traits.includes('Vegan')) return [];
  const text = `${name} ${ingredients ?? ''}`.replace(NOT_MEAT, ' ');
  const found = new Set<Meat>();
  for (const meat of MEATS) if (WORDS[meat].test(text)) found.add(meat);
  for (const t of traits) if (TRAIT_TO_MEAT[t]) found.add(TRAIT_TO_MEAT[t]);
  return MEATS.filter((m) => found.has(m));
}
