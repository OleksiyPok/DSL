// The page: connects the ui-*.js modules, the controls of the settings and the events of the bus.
import { EventTypes } from "../core/event-types.js";
import { createAppMenu } from "./app-menu.js";
import { createHelp } from "./help.js";
import { closeLiveLists } from "./live-select.js";
import { createLookup } from "./lookup.js";
import { createModalHistory, createModals } from "./modals.js";
import { updateModalSnap } from "./scroll-steps.js";
import { createSounds } from "./sounds.js";
import { createSpeech } from "./speech.js";
import { createTheme } from "./theme.js";
import { cacheElements, createUiContext } from "./ui-elements.js";
import { createUiLabels } from "./ui-labels.js";

export function createUI({ bus, store, config, langLoader, utils }) {
  const ctx = createUiContext({ bus, store, config, utils, langLoader });
  cacheElements(ctx);
  // The texts changed: the theme, the menu and the main screen follow them
  ctx.onLabelsUpdated = (texts) => {
    theme.updateLabels(texts);
    appMenu.updateTexts(texts);
    speech.updateTexts(texts);
    sounds.updateTexts(texts);
    lookup.updateTexts(texts);
  };
  const { elements } = ctx;

  const saveFromUI = () => bus.emit(EventTypes.SETTINGS_APPLY_TO_UI, { saveFromUI: true });

  const theme = createTheme(ctx);
  const speech = createSpeech(ctx, { onChange: saveFromUI });
  const sounds = createSounds(ctx, speech, { onChange: saveFromUI });
  const lookup = createLookup(ctx, speech, sounds);
  const help = createHelp(ctx);
  const labels = createUiLabels(ctx);
  const settingsWindow = createModals({ elements });
  const appMenu = createAppMenu({ bus, getTexts: (lang) => langLoader.getTexts(lang) });
  theme.renderThemeSelectOptions();

  const modalHistory = createModalHistory({
    isAnyOpen: () => help.isAppHelpModalOpen() || settingsWindow.isSettingsModalOpen() || appMenu.isAboutOpen(),
    closeAll: () => {
      appMenu.closeAbout();
      help.closeHelpModal();
      closeLiveLists();
      settingsWindow.closeSettingsModal();
    },
  });
  const { getTexts, showAlert, updateUILabels } = labels;

  // The settings go to the page (when the app starts, and after "Reset defaults")
  function applySettingsToUI(s) {
    elements.uiLangSelect.value = s.uiLang;
    theme.applyThemeFromSettings({ thema: s.thema });
    speech.apply(s);
    sounds.apply(s);
    updateUILabels(s.uiLang);
  }

  // The settings from the page
  function readSettingsFromUI() {
    return {
      uiLang: elements.uiLangSelect.value,
      thema: theme.getThemaFromSelects() || store.getSettings().thema,
      voice: speech.getVoiceName(),
      rate: speech.getRate(),
      allVoices: speech.getAllVoices(),
      openGroup: sounds.getOpenGroup(),
    };
  }

  // The developer row: shown when developerMode is on
  function setDeveloperVisibility(appCfg) {
    if (elements.developerPanel) elements.developerPanel.style.display = appCfg?.developerMode ? "flex" : "none";
  }

  /* ---------- Handlers ---------- */

  function bindAppearance() {
    const E = elements;
    E.uiLangSelect.addEventListener("change", () => {
      bus.emit(EventTypes.UI_LANG_CHANGED, { lang: E.uiLangSelect.value });
      saveFromUI();
      if (help.isAppHelpModalOpen()) help.loadHelpContent();
    });
    const onThemaChange = () => {
      theme.applyThemeFromSelects();
      saveFromUI();
    };
    E.themaSelect.addEventListener("change", onThemaChange);
    E.themaModeSelect.addEventListener("change", onThemaChange);
    E.themaModeBtn.addEventListener("click", () => {
      theme.nextThemaMode();
      onThemaChange();
    });
    E.resetSettingsBtn.addEventListener("click", () => bus.emit(EventTypes.SETTINGS_RESET));
  }

  function bindWindows() {
    const E = elements;
    E.helpAppBtn.addEventListener("click", () => bus.emit(EventTypes.UI_HELP_MODAL_OPEN));
    E.helpAppCloseBtn.addEventListener("click", () => bus.emit(EventTypes.UI_HELP_MODAL_CLOSE));
    E.helpAppModal.addEventListener("click", (e) => {
      if (e.target === E.helpAppModal) bus.emit(EventTypes.UI_HELP_MODAL_CLOSE);
    });
    E.settingsAppBtn.addEventListener("click", () => bus.emit(EventTypes.UI_SETTINGS_MODAL_OPEN));
    E.settingsAppCloseBtn.addEventListener("click", () => bus.emit(EventTypes.UI_SETTINGS_MODAL_CLOSE));
    E.settingsAppModal.addEventListener("click", (e) => {
      if (e.target === E.settingsAppModal) bus.emit(EventTypes.UI_SETTINGS_MODAL_CLOSE);
    });
  }

  function bindEventSubscriptions() {
    bus.on(EventTypes.UI_HELP_MODAL_OPEN, () => {
      help.loadHelpContent();
      help.openHelpModal();
      modalHistory.opened();
    });
    bus.on(EventTypes.UI_HELP_MODAL_CLOSE, () => {
      help.closeHelpModal();
      modalHistory.closed();
    });
    bus.on(EventTypes.UI_SETTINGS_MODAL_OPEN, () => {
      settingsWindow.openSettingsModal();
      updateModalSnap();
      modalHistory.opened();
    });
    bus.on(EventTypes.UI_SETTINGS_MODAL_CLOSE, () => {
      closeLiveLists();
      settingsWindow.closeSettingsModal();
      modalHistory.closed();
    });
    bus.on(EventTypes.UI_ABOUT_MODAL_OPEN, () => {
      appMenu.openAbout();
      modalHistory.opened();
    });
    bus.on(EventTypes.UI_ABOUT_MODAL_CLOSE, () => {
      appMenu.closeAbout();
      modalHistory.closed();
    });
  }

  function init() {
    bindAppearance();
    bindWindows();
    speech.init();
    sounds.init();
    lookup.init();
    appMenu.init();
    bindEventSubscriptions();
  }

  return {
    elements,
    getTexts,
    showAlert,
    updateUILabels,
    applySettingsToUI,
    readSettingsFromUI,
    setDeveloperVisibility,
    isAppHelpModalOpen: help.isAppHelpModalOpen,
    isSettingsModalOpen: settingsWindow.isSettingsModalOpen,
    isAboutModalOpen: appMenu.isAboutOpen,
    isMenuOpen: appMenu.isMenuOpen,
    closeMenu: appMenu.closeMenu,
    init,
  };
}
