// Settings: current values, defaults and saving to localStorage
import { STORAGE_KEY } from "./config.js";
import { THEME_VALUES, resolveThemaKey } from "./theme-registry.js";
import { EventTypes } from "./event-types.js";

export function createState({ bus, config }) {
  const Storage = {
    save(s) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch (e) {}
    },
    load() {
      try {
        const v = localStorage.getItem(STORAGE_KEY);
        return v ? JSON.parse(v) : null;
      } catch (e) {
        return null;
      }
    },
  };

  // Defaults come from config/config.json (store.setDefaultActive)
  let defaultsActive = {};
  let current = {};

  function setDefaultActive(defs) {
    defaultsActive = { ...defaultsActive, ...(defs || {}) };
  }

  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback);

  // Speech rate: 0.5 ... 1.2 in steps of 0.1
  function clampRate(value, fallback) {
    const n = Number(value);
    const v = Number.isFinite(n) && value !== "" && value !== null ? n : Number(fallback);
    return Math.min(1.2, Math.max(0.5, Math.round((Number.isFinite(v) ? v : 1) * 10) / 10));
  }

  // Complete, checked settings: saved values on top of the defaults
  function mergeWithDefaults(stored, defaults) {
    const src = stored && typeof stored === "object" ? stored : {};
    const base = defaults || {};
    return {
      uiLang: pick(config.UI_LANGS, src.uiLang, base.uiLang),
      thema: pick(THEME_VALUES, resolveThemaKey(src.thema), base.thema),
      voice: typeof src.voice === "string" ? src.voice : String(base.voice || ""),
      rate: clampRate(src.rate, base.rate),
      openGroup: Number.isInteger(src.openGroup) && src.openGroup >= -1 ? src.openGroup : Number(base.openGroup ?? 0),
      allVoices: typeof src.allVoices === "boolean" ? src.allVoices : Boolean(base.allVoices),
    };
  }

  function setSettings(s) {
    current = { ...current, ...(s || {}) };
    bus.emit(EventTypes.CONFIG_LOADED, current);
  }

  function getSettings() {
    return { ...current };
  }

  function saveSettings(s) {
    const toSave = mergeWithDefaults(s || {}, defaultsActive);
    current = toSave;
    Storage.save(toSave);
    bus.emit(EventTypes.SETTINGS_SAVE, toSave);
  }

  function loadSettingsFromLocal() {
    const raw = Storage.load() || {};
    return { raw, merged: mergeWithDefaults(raw, defaultsActive) };
  }

  function getDefaultActive() {
    return { ...defaultsActive };
  }

  return {
    setDefaultActive,
    setSettings,
    getSettings,
    saveSettings,
    loadSettingsFromLocal,
    getDefaultActive,
    // The settings of a state without saved data: used by "Reset defaults"
    getDefaultSettings: () => mergeWithDefaults(null, defaultsActive),
  };
}
