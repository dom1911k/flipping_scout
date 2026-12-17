/**
 * §6.4 "simple everyday foods" in the food database (BLS 4.0), with the words people actually
 * type, in German and English. The official names are stiff ("Reis poliert, roh", "Hafer
 * Flocken", "Teigwaren eifrei"), so these words point at the obvious food. Words are matched
 * without accents and in lower case. Add more here; nothing else has to change.
 *
 * Codes checked against the official code list of BLS 4.0 (Max Rubner-Institut, CC BY 4.0).
 */
export const EVERYDAY: { code: string; words: string[] }[] = [
  // Grains, pasta, bread
  { code: 'C352000', words: ['reis', 'rice', 'weisser reis', 'white rice', 'basmati', 'jasminreis', 'jasmine rice', 'sushireis'] },
  { code: 'C352032', words: ['reis', 'rice', 'gekochter reis', 'cooked rice'] },
  { code: 'C351000', words: ['vollkornreis', 'naturreis', 'brown rice'] },
  { code: 'C351032', words: ['vollkornreis', 'naturreis', 'brown rice'] },
  { code: 'E401000', words: ['nudeln', 'pasta', 'spaghetti', 'penne', 'fusilli', 'noodles', 'teigwaren'] },
  { code: 'E401032', words: ['nudeln', 'pasta', 'spaghetti', 'penne', 'fusilli', 'noodles', 'teigwaren'] },
  { code: 'C133000', words: ['haferflocken', 'hafer', 'oats', 'oatmeal', 'rolled oats', 'porridge oats'] },
  { code: 'C133032', words: ['porridge', 'haferbrei'] },
  { code: 'C512000', words: ['musli', 'muesli'] },
  { code: 'B251000', words: ['brot', 'bread', 'mischbrot'] },
  { code: 'B101000', words: ['vollkornbrot', 'brot', 'bread', 'wholemeal bread', 'whole grain bread'] },
  { code: 'B314000', words: ['toast', 'toastbrot', 'toast bread'] },
  { code: 'B511000', words: ['brotchen', 'semmel', 'schrippe', 'roll', 'bread roll'] },

  // Eggs, dairy
  { code: 'E111100', words: ['ei', 'eier', 'egg', 'eggs', 'huhnerei'] },
  { code: 'E111132', words: ['ei', 'eier', 'egg', 'eggs', 'gekochtes ei', 'boiled egg'] },
  { code: 'M710100', words: ['skyr'] },
  { code: 'M713100', words: ['quark', 'magerquark', 'low fat quark'] },
  { code: 'M711100', words: ['huttenkase', 'korniger frischkase', 'cottage cheese'] },
  { code: 'M141300', words: ['joghurt', 'jogurt', 'yogurt', 'yoghurt', 'naturjoghurt'] },
  { code: 'M141200', words: ['joghurt', 'jogurt', 'yogurt', 'yoghurt', 'fettarmer joghurt', 'low fat yogurt'] },
  { code: 'M111300', words: ['milch', 'milk', 'vollmilch', 'whole milk'] },
  { code: 'M111200', words: ['milch', 'milk', 'fettarme milch', 'low fat milk'] },
  { code: 'Q630000', words: ['butter'] },
  { code: 'M402500', words: ['kase', 'cheese', 'gouda'] },
  { code: 'M032100', words: ['mozzarella'] },

  // Meat, fish, tofu
  { code: 'V416100', words: ['hahnchenbrust', 'huhnchenbrust', 'hahnchen', 'huhnchen', 'chicken', 'chicken breast', 'hahnchenbrustfilet'] },
  { code: 'V416132', words: ['hahnchenbrust', 'huhnchenbrust', 'hahnchen', 'huhnchen', 'chicken', 'chicken breast', 'hahnchenbrustfilet'] },
  { code: 'V481000', words: ['pute', 'putenbrust', 'turkey', 'turkey breast'] },
  { code: 'U010100', words: ['hackfleisch', 'hack', 'rinderhack', 'mince', 'beef mince', 'minced beef', 'ground beef'] },
  { code: 'T410100', words: ['lachs', 'salmon'] },
  { code: 'T121902', words: ['thunfisch', 'tuna', 'thunfisch dose', 'canned tuna'] },
  { code: 'H861000', words: ['tofu'] },

  // Fruit and vegetables
  { code: 'F503100', words: ['banane', 'banana'] },
  { code: 'F110100', words: ['apfel', 'apple'] },
  { code: 'F603100', words: ['orange'] },
  { code: 'F301100', words: ['erdbeere', 'erdbeeren', 'strawberry', 'strawberries'] },
  { code: 'F304100', words: ['heidelbeere', 'heidelbeeren', 'blaubeere', 'blaubeeren', 'blueberry', 'blueberries'] },
  { code: 'F502100', words: ['avocado'] },
  { code: 'K110100', words: ['kartoffel', 'kartoffeln', 'potato', 'potatoes'] },
  { code: 'K110132', words: ['kartoffel', 'kartoffeln', 'potato', 'potatoes', 'salzkartoffeln'] },
  { code: 'K420100', words: ['susskartoffel', 'sweet potato'] },
  { code: 'G312100', words: ['brokkoli', 'broccoli'] },
  { code: 'G312132', words: ['brokkoli', 'broccoli'] },
  { code: 'G561100', words: ['tomate', 'tomaten', 'tomato', 'tomatoes'] },
  { code: 'G520100', words: ['gurke', 'salatgurke', 'cucumber'] },
  { code: 'G620100', words: ['karotte', 'karotten', 'mohre', 'mohren', 'carrot', 'carrots'] },
  { code: 'G211100', words: ['spinat', 'spinach'] },
  { code: 'G210132', words: ['spinat', 'spinach'] },
  { code: 'G543100', words: ['paprika', 'bell pepper', 'red pepper'] },
  { code: 'G480100', words: ['zwiebel', 'zwiebeln', 'onion', 'onions'] },

  // Pulses, nuts, fats, sweet
  { code: 'H725100', words: ['linsen', 'linse', 'lentils', 'lentil'] },
  { code: 'H730132', words: ['linsen', 'linse', 'lentils', 'lentil'] },
  { code: 'G770400', words: ['kichererbsen', 'chickpeas'] },
  { code: 'G770432', words: ['kichererbsen', 'chickpeas'] },
  { code: 'H742100', words: ['kidneybohnen', 'kidney beans'] },
  { code: 'H742132', words: ['kidneybohnen', 'kidney beans'] },
  { code: 'H880200', words: ['erdnussbutter', 'erdnusscreme', 'peanut butter'] },
  { code: 'H210100', words: ['mandeln', 'mandel', 'almonds', 'almond'] },
  { code: 'H120100', words: ['walnuss', 'walnusse', 'walnut', 'walnuts'] },
  { code: 'Q120000', words: ['olivenol', 'olive oil'] },
  { code: 'S120000', words: ['honig', 'honey'] },
  { code: 'S111000', words: ['zucker', 'sugar'] },

  // Drinks and sauces
  { code: 'N410100', words: ['kaffee', 'coffee', 'espresso'] },
  { code: 'N410200', words: ['milchkaffee', 'kaffee mit milch', 'coffee with milk'] },
  { code: 'N630000', words: ['tee', 'tea', 'schwarztee', 'black tea'] },
  { code: 'P163000', words: ['bier', 'beer', 'pils'] },
  { code: 'N110000', words: ['wasser', 'water'] },
  { code: 'R143000', words: ['sojasauce', 'sojasosse', 'soy sauce'] },
];
