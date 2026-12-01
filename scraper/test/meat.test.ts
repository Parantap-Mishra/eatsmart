import { describe, expect, it } from 'vitest';
import { meatTags } from '../src/meat.js';

describe('meatTags', () => {
  it('finds beef UIUC never tags, from the name or ingredients', () => {
    // Real UIUC dishes with no beef tag (traits: Alcohol, Sulfites)
    expect(meatTags('Chimichurri Beef', '', ['Alcohol', 'Sulfites'])).toEqual(['beef']);
    expect(meatTags('Grilled Balsamic Flank Steak', '', ['Alcohol', 'Corn', 'Sulfites'])).toEqual(['beef']);
    expect(meatTags('Chili', 'GROUND BEEF, KIDNEY BEANS, TOMATOES, CHILI POWDER', [])).toEqual(['beef']);
  });

  it('reads chicken and turkey from ingredients', () => {
    expect(meatTags('Chicken, White & Wild Rice Soup', 'WATER, CHICKEN, WILD RICE', ['Corn', 'Milk'])).toEqual(['chicken']);
    expect(meatTags('Club Sandwich', 'TURKEY BREAST, BACON, BREAD', [])).toEqual(['pork', 'turkey']);
  });

  it("counts stock and broth too (a no-beef eater cares about beef stock)", () => {
    expect(meatTags('French Onion Soup', 'ONIONS, BEEF STOCK, CHEESE', [])).toEqual(['beef']);
  });

  it('uses UIUC tags for pork, fish and shellfish', () => {
    expect(meatTags('Bacon Bits', '', ['Corn', 'Pork', 'Local'])).toEqual(['pork']);
    expect(meatTags('Seafood Pasta', 'PASTA, SHRIMP, COD', ['Fish', 'Shellfish'])).toEqual(['fish', 'shellfish']);
  });

  it('trusts UIUC Vegetarian/Vegan tags: plant-based "chicken" is not chicken', () => {
    expect(meatTags('Plant-Based Chicken Nuggets', 'SOY PROTEIN, WHEAT', ['Vegan', 'Vegetarian'])).toEqual([]);
    expect(meatTags('Vegetarian Sausage Patties', 'SOY, EGGS', ['Vegetarian'])).toEqual([]);
  });

  it('ignores plant-based meat names even without a veg tag', () => {
    expect(meatTags('Beyond Burger Patty', 'PEA PROTEIN, COCONUT OIL', [])).toEqual([]);
    expect(meatTags('Plant-Based Beef Crumbles', 'SOY', [])).toEqual([]);
  });

  it('does not confuse lookalike words', () => {
    expect(meatTags('Chickpea Curry', 'CHICKPEAS, COCONUT MILK', [])).toEqual([]);
    expect(meatTags('Hamburger Bun', 'WHEAT FLOUR, YEAST', [])).toEqual([]);
  });

  it('returns nothing for plain vegetables', () => {
    expect(meatTags('Herb Roasted Cauliflower', 'CAULIFLOWER, OLIVE OIL, HERBS', ['Vegan'])).toEqual([]);
  });
});
