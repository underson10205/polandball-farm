// LocalStorage セーブ (Phase 1: 図鑑の発見状況・設定のみ。以降のPhaseで拡張)
window.PFStorage = (() => {
  const KEY = 'polandball-farm-save-v1';
  const defaults = () => ({ version: 1, money: 1000, discovered: [], ranch: null, retired: [], hall: [], settings: { sound: true } });
  function load() {
    try { return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return defaults(); }
  }
  function save(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* noop */ } }
  return { load, save, defaults };
})();
