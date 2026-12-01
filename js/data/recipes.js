// 併合レシピ (全公開): [素材A, 素材B, 結果]
(function (root) {
  const RECIPES = [
    // F
    ['poland', 'lithuania', 'plc'],
    ['prussia', 'austria', 'germany'],
    ['england', 'scotland', 'uk'],
    ['spain', 'france', 'iberia'],
    ['muscovy', 'lithuania', 'russia'],
    ['usa13', 'england', 'usa'],
    ['japan', 'usa13', 'korea'],
    ['japan', 'muscovy', 'china'],
    ['italy', 'spain', 'rome_city'],
    // E
    ['germany', 'prussia', 'german_empire'],
    ['austria', 'plc', 'austria_hungary'],
    ['france', 'italy', 'napoleon'],
    ['iberia', 'spain', 'spanish_empire'],
    ['japan', 'korea', 'shogunate'],
    ['uk', 'usa', 'canada'],
    ['iberia', 'usa13', 'brazil'],
    ['germany', 'italy', 'switzerland'],
    // D
    ['uk', 'canada', 'british_empire'],
    ['russia', 'plc', 'ussr'],
    ['german_empire', 'austria_hungary', 'hre'],
    ['rome_city', 'napoleon', 'roman_empire'],
    ['china', 'russia', 'mongol'],
    ['china', 'shogunate', 'ming'],
    // C
    ['napoleon', 'hre', 'eu'],
    ['usa', 'british_empire', 'nato'],
    ['brazil', 'ming', 'brics'],
    ['shogunate', 'mongol', 'asean'],
    ['roman_empire', 'austria_hungary', 'byzantine'],
    // B
    ['ussr', 'mongol', 'eurasia'],
    ['eu', 'byzantine', 'pan_europe'],
    ['nato', 'asean', 'pacific'],
    // A
    ['pan_europe', 'pacific', 'un'],
    ['eurasia', 'brics', 'world_empire'],
    ['plc', 'pacific', 'nasa_poland'],
    // S
    ['un', 'world_empire', 'earthball'],
    ['un', 'nasa_poland', 'space_poland'],
  ].map(([a, b, result]) => ({ a, b, result }));

  const key = (x, y) => [x, y].sort().join('+');
  const PAIR_MAP = {};
  RECIPES.forEach((r) => { PAIR_MAP[key(r.a, r.b)] = r.result; });

  // 2体を併合した結果のIDを返す。レシピ外は null (呼び出し側で救済処理: ランク計算など)
  function findResult(x, y) { return PAIR_MAP[key(x, y)] || null; }
  function recipesFor(id) { return RECIPES.filter((r) => r.result === id); }
  function usedIn(id) { return RECIPES.filter((r) => r.a === id || r.b === id); }

  const api = { RECIPES, findResult, recipesFor, usedIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PFRecipes = api;
})(typeof window !== 'undefined' ? window : globalThis);
