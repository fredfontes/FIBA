(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});
  const SAVE_KEY = 'fiba_pwa_save_v2';
  const CLUBS_STORAGE_KEY = 'fiba_studio_clubs_v8';

  const DEFAULT_SETTINGS = {
    musicOn: true,
    musicVol: 0.40,
    crowdOn: true,
    crowdVol: 0.35,
    sfxOn: true,
    sfxVol: 0.85,
    renderFilter: 'ps2',   // 'ps2' | 'clean' | 'pixel' | 'psx'
    cameraMode: 'live',    // 'live' | 'lateral' | 'dinamica'
    courtReflection: true,
    difficulty: 'normal'   // 'facil' | 'normal' | 'dificil'
  };

  const DEFAULT_QUICK = {
    homeId: 'urubu',
    awayId: 'porco',
    arena: 'campo',        // 'campo' (11x11) | 'quadra' (5x5) | 'suburbio' (5x5 Clandestino) | 'clandestino' (5x5 Cyberpunk)
    format: '11v11',
    formation: '4-3-3',    // '4-3-3' | '4-4-2' | '4-2-4' | '4-5-1' | '3-4-3' | '3-3-4' | '3-5-2'
    halfMinutes: 2         // 1 | 2 | 3 | 5
  };

  const DEFAULT_SAVE = {
    hasVisited: false,
    settings: Object.assign({}, DEFAULT_SETTINGS),
    quickMatch: Object.assign({}, DEFAULT_QUICK),
    career: {
      titles: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      suburbioUnlocked: false,
      clandestinoUnlocked: false
    },
    tournament: null
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  FIBA.loadAllClubs = function () {
    try {
      const raw = localStorage.getItem(CLUBS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 20) {
          return parsed;
        }
      }
    } catch (e) {
      // ignore
    }
    return FIBA.getDefaultClubs();
  };

  FIBA.loadSave = function () {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return clone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      return {
        settings: Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {}),
        quickMatch: Object.assign({}, DEFAULT_QUICK, parsed.quickMatch || {}),
        career: Object.assign({}, DEFAULT_SAVE.career, parsed.career || {}),
        tournament: parsed.tournament || null
      };
    } catch (e) {
      return clone(DEFAULT_SAVE);
    }
  };

  FIBA.persistSave = function (save) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (e) {
      // ignore
    }
  };

  FIBA.resetAllProgress = function () {
    const fresh = clone(DEFAULT_SAVE);
    FIBA.persistSave(fresh);
    return fresh;
  };
})(window);
