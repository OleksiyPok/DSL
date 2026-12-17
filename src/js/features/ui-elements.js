// Elements of the page (found once by selector) and the state shared by the ui-*.js modules.
export const SELECTORS = {
  helpAppBtn: "#helpAppBtn",
  helpAppModal: "#helpAppModal",
  helpAppCloseBtn: "#helpAppCloseBtn",
  helpAppContent: "#helpAppContent",
  helpTitle: "#helpTitle",
  settingsAppBtn: "#settingsAppBtn",
  settingsAppModal: "#settingsAppModal",
  settingsAppCloseBtn: "#settingsAppCloseBtn",
  settingsTitle: "#settingsTitle",
  uiLangSelect: "#uiLangSelect",
  uiLangLabel: "#uiLangLabel",
  themaModeSelect: "#themaModeSelect",
  themaModeBtn: "#themaModeBtn",
  themaModeIcon: "#themaModeIcon",
  themaSelect: "#themaSelect",
  labelThema: "#labelThema",
  labelThemaMode: "#labelThemaMode",
  resetSettingsBtn: "#resetSettingsBtn",
  resetSettingsText: "#resetSettingsText",
  developerPanel: "#developer",
  voiceSelect: "#voiceSelect",
  voiceLabel: "#voiceLabel",
  allVoicesBox: "#allVoicesBox",
  allVoicesLabel: "#allVoicesLabel",
  rateInput: "#rateInput",
  rateOutput: "#rateOutput",
  rateLabel: "#rateLabel",

  // Main screen
  lookupForm: "#lookupForm",
  lookupInput: "#lookupInput",
  lookupBtn: "#lookupBtn",
  lookupResult: "#lookupResult",
  notice: "#notice",
  groupNav: "#groupNav",
  groupNavWrap: "#groupNavWrap",
  legendText: "#legendText",
  soundPanel: "#soundPanel",
  emptyText: "#emptyText",
  footerText: "#footerText",
};

// ctx = { bus, store, config, utils, langLoader, elements } is passed to every ui-*.js module
export function createUiContext({ bus, store, config, utils, langLoader }) {
  return {
    bus,
    store,
    config,
    utils,
    langLoader,
    elements: {},
  };
}

export function cacheElements({ elements }) {
  for (const key in SELECTORS) elements[key] = document.querySelector(SELECTORS[key]) || null;
}
