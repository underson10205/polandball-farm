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
    // ---- 追加44レシピ (全80レシピ) ----
    ["spain", "england", "portugal"],
    ["prussia", "england", "netherlands"],
    ["france", "prussia", "belgium"],
    ["poland", "muscovy", "ukraine"],
    ["sweden", "norway", "denmark"],
    ["scotland", "usa13", "australia"],
    ["mexico", "spain", "argentina"],
    ["egypt", "turkey", "saudi"],
    ["japan", "india", "vietnam"],
    ["india", "spain", "thailand"],
    ["sweden", "denmark", "kalmar"],
    ["turkey", "rome_city", "ottoman"],
    ["greece", "rome_city", "sparta"],
    ["egypt", "rome_city", "ancient_egypt"],
    ["mexico", "iberia", "aztec"],
    ["argentina", "mexico", "inca"],
    ["india", "saudi", "mughal"],
    ["norway", "denmark", "viking"],
    ["netherlands", "portugal", "dutch_empire"],
    ["india", "china", "nepal"],
    ["kalmar", "finland", "nordic"],
    ["ottoman", "mughal", "persia"],
    ["greece", "sparta", "macedon"],
    ["ancient_egypt", "spanish_empire", "carthage"],
    ["aztec", "inca", "maya"],
    ["russia", "mughal", "kazakh"],
    ["ancient_egypt", "switzerland", "israel"],
    ["china", "nepal", "singapore"],
    ["norway", "canada", "antarctica"],
    ["persia", "saudi", "arab_league"],
    ["carthage", "ancient_egypt", "african_union"],
    ["maya", "brazil", "latam"],
    ["australia", "antarctica", "oceania"],
    ["kazakh", "ming", "silk_road"],
    ["macedon", "roman_empire", "mediterranean"],
    ["latam", "nato", "americas"],
    ["silk_road", "arab_league", "orient"],
    ["african_union", "mediterranean", "afro_eurasia"],
    ["oceania", "nordic", "polar_union"],
    ["polar_union", "pacific", "moon_base"],
    ["americas", "pan_europe", "mars_colony"],
    ["afro_eurasia", "orient", "atlantis_king"],
    ["moon_base", "mars_colony", "solar_system"],
    ["nasa_poland", "atlantis_king", "galaxy_ball"],
    // ---- 追加46レシピ (全126レシピ) ----
    ["ireland", "scotland", "celtic"],
    ["czech", "austria", "v4_early"],
    ["hungary", "poland", "magyar"],
    ["morocco", "egypt", "maghreb"],
    ["spain", "japan", "philippines"],
    ["mexico", "morocco", "chile"],
    ["belgium", "netherlands", "benelux"],
    ["ukraine", "russia", "kievan_rus"],
    ["vietnam", "thailand", "indochina"],
    ["celtic", "ireland", "celtic_empire"],
    ["v4_early", "czech", "czechoslovakia"],
    ["magyar", "plc", "visegrad"],
    ["maghreb", "spain", "andalus"],
    ["philippines", "vietnam", "maritime_sea"],
    ["chile", "argentina", "andes_union"],
    ["finland", "ukraine", "grand_finland"],
    ["viking", "celtic_empire", "north_sea"],
    ["dutch_empire", "maritime_sea", "voc_empire"],
    ["benelux", "france", "burgundy"],
    ["kievan_rus", "grand_finland", "cossack"],
    ["indochina", "thailand", "khmer"],
    ["czechoslovakia", "visegrad", "central_europe"],
    ["andalus", "ottoman", "caliphate"],
    ["andes_union", "inca", "gran_colombia"],
    ["benelux", "german_empire", "hanseatic"],
    ["indochina", "nepal", "siam_empire"],
    ["israel", "singapore", "cyber_cube"],
    ["north_sea", "burgundy", "atlantic_union"],
    ["voc_empire", "khmer", "spice_empire"],
    ["cossack", "central_europe", "eastern_bloc"],
    ["caliphate", "persia", "golden_crescent"],
    ["gran_colombia", "carthage", "south_america"],
    ["hanseatic", "nordic", "baltic_empire"],
    ["siam_empire", "kazakh", "himalaya_king"],
    ["cyber_cube", "asean", "silicon_world"],
    ["atlantic_union", "baltic_empire", "north_atlantic"],
    ["spice_empire", "himalaya_king", "indian_ocean"],
    ["eastern_bloc", "ussr", "slavic_union"],
    ["golden_crescent", "byzantine", "neo_ottoman"],
    ["south_america", "oceania", "southern_cross"],
    ["silicon_world", "pan_europe", "cyber_earth"],
    ["north_atlantic", "indian_ocean", "seven_seas"],
    ["slavic_union", "neo_ottoman", "hyper_eurasia"],
    ["southern_cross", "polar_union", "titan_colony"],
    ["cyber_earth", "seven_seas", "omega_cosmos"],
    ["hyper_eurasia", "titan_colony", "big_bang_ball"],
  ].map(([a, b, result]) => ({ a, b, result }));

  const key = (x, y) => [x, y].sort().join('+');
  const PAIR_MAP = {};
  RECIPES.forEach((r) => { PAIR_MAP[key(r.a, r.b)] = r.result; });

  // 2体を併合した結果のIDを返す。レシピ外は null (呼び出し側で救済処理: ランク計算など)
  function findResult(x, y) { return PAIR_MAP[key(x, y)] || null; }
  function recipesFor(id) { return RECIPES.filter((r) => r.result === id); }
  function usedIn(id) { return RECIPES.filter((r) => r.a === id || r.b === id); }

  // Gランクからそのキャラを作るのに必要なGランク各キャラの体数を集計
  function calcBaseGNeeds(id) {
    const out = {};
    const walk = (cid) => {
      const rs = recipesFor(cid);
      if (!rs.length) { out[cid] = (out[cid] || 0) + 1; return; }
      walk(rs[0].a);
      walk(rs[0].b);
    };
    walk(id);
    return out;
  }
  // Gランクまでの合体ツリー構造を返す
  function buildTree(id) {
    const rs = recipesFor(id);
    if (!rs.length) return { id, left: null, right: null };
    return { id, left: buildTree(rs[0].a), right: buildTree(rs[0].b) };
  }

  const api = { RECIPES, calcBaseGNeeds, buildTree, findResult, recipesFor, usedIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PFRecipes = api;
})(typeof window !== 'undefined' ? window : globalThis);
