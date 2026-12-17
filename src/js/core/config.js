// Constants and the default settings (config/config.json).

// Shown on the main screen (change it with every change of the app)
export const APP_VERSION = "0.5.1";

// Key of the saved settings in localStorage
export const STORAGE_KEY = "DSL-settings";

// Folder of the help pages
export const HELP_DIR = "docs/help/";

// Languages of the help pages (docs/help/help.<lang>.html); a missing page is replaced by the English one
export const HELP_LANGS = [
  "ar",
  "cs",
  "de",
  "en",
  "es",
  "fr",
  "it",
  "nl",
  "pl",
  "pt",
  "ru",
  "tr",
  "uk",
];

// Language chosen in the help window
export const HELP_LANGUAGE_KEY = "DSL-help-language";

// Language of the speech output
export const SPEECH_LANG = "nl-NL";

// Table of the sounds (made from data/klanken.txt by tools/build.py)
export const SOUNDS_URL = "src/data/klanken.json";

// Default settings come only from config/config.json.
export function createConfig() {
  const PATHS = {
    CONFIG: "config/config.json",
    UI_TEXTS_DIR: "src/i18n",
  };
  // Languages of the interface (src/i18n)
  const UI_LANGS = Object.freeze([
    "ar",
    "cs",
    "de",
    "en",
    "es",
    "fr",
    "it",
    "nl",
    "pl",
    "pt",
    "ru",
    "tr",
    "uk",
  ]);

  async function load() {
    const res = await fetch(PATHS.CONFIG, { cache: "no-store" });
    if (!res.ok) throw new Error(`${PATHS.CONFIG}: ${res.status}`);
    return res.json();
  }

  return { PATHS, UI_LANGS, load };
}

// Pronunciation dictionary (made by tools/woordenboek.py)
export const DICTIONARY_URL = "src/data/woordenboek.json";
