/**
 * §6.3 "Start with empty templates for dishes I actually cook, and let me fill in amounts."
 * Each ingredient points at the food database (BLS 4.0 code), so typing the grams is enough.
 * Rice, pasta, bulgur and potatoes are weighed raw/dry, the way they go into the pot.
 * Kimchi isn't in the database: scan its pack or type its numbers once.
 */
export interface TemplateItem {
  name: string;
  code?: string;
  prep?: 'raw' | 'cooked';
}

export const TEMPLATES: { name: string; items: TemplateItem[] }[] = [
  {
    name: 'Tofu stir-fry with rice',
    items: [
      { name: 'Tofu', code: 'H861000' },
      { name: 'Rice', code: 'C352000', prep: 'raw' },
      { name: 'Broccoli', code: 'G312100', prep: 'raw' },
      { name: 'Bell pepper', code: 'G543100' },
      { name: 'Soy sauce', code: 'R143000' },
      { name: 'Rapeseed oil', code: 'Q180000' },
    ],
  },
  {
    name: 'Korean beef and rice',
    items: [
      { name: 'Beef mince', code: 'U010100', prep: 'raw' },
      { name: 'Rice', code: 'C352000', prep: 'raw' },
      { name: 'Onion', code: 'G480100', prep: 'raw' },
      { name: 'Garlic', code: 'G490100' },
      { name: 'Soy sauce', code: 'R143000' },
      { name: 'Sesame oil', code: 'Q230000' },
      { name: 'Honey', code: 'S120000' },
    ],
  },
  {
    name: 'Rice-cooker salmon rice with butter',
    items: [
      { name: 'Rice', code: 'C352000', prep: 'raw' },
      { name: 'Salmon', code: 'T410100' },
      { name: 'Butter', code: 'Q630000' },
      { name: 'Soy sauce', code: 'R143000' },
    ],
  },
  {
    name: 'Oven potatoes with salmon',
    items: [
      { name: 'Potatoes', code: 'K110100', prep: 'raw' },
      { name: 'Salmon', code: 'T410100' },
      { name: 'Olive oil', code: 'Q120000' },
    ],
  },
  {
    name: 'Whole tomato rice',
    items: [
      { name: 'Rice', code: 'C352000', prep: 'raw' },
      { name: 'Tomato', code: 'G561100', prep: 'raw' },
      { name: 'Olive oil', code: 'Q120000' },
    ],
  },
  {
    name: 'Kimchi tuna rice',
    items: [
      { name: 'Rice', code: 'C352000', prep: 'raw' },
      { name: 'Tuna, canned', code: 'T121902' },
      { name: 'Kimchi' },
      { name: 'Egg', code: 'E111100' },
      { name: 'Sesame oil', code: 'Q230000' },
    ],
  },
  {
    name: 'Tabbouleh',
    items: [
      { name: 'Bulgur', code: 'C119100', prep: 'raw' },
      { name: 'Tomato', code: 'G561100', prep: 'raw' },
      { name: 'Cucumber', code: 'G520100', prep: 'raw' },
      { name: 'Parsley', code: 'G250100' },
      { name: 'Spring onion', code: 'G482100', prep: 'raw' },
      { name: 'Olive oil', code: 'Q120000' },
      { name: 'Lemon juice', code: 'F601600' },
    ],
  },
];
