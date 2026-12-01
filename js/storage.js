// LocalStorage セーブ。ゲーム状態 G (PFFarm.newGame の形) をそのまま保存する。
window.PFStorage = (() => {
  const KEY = 'polandball-farm-save-v2';
  function load() {
    const base = PFFarm.newGame();
    try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return base; }
  }
  function save(G) { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* noop */ } }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) { /* noop */ } return PFFarm.newGame(); }
  return { load, save, reset };
})();
