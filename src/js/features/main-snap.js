// Scroll step of the main screen (CSS scroll-snap): the page is pressed to the search row.
// The settings window has its own steps (scroll-steps.js).
import { contentTop, fitSnapSpacer, snapOffset } from "./scroll-steps.js";

export function updateMainSnap() {
  const container = document.getElementById("scrollContainer");
  const search = document.querySelector(".section-block-source");
  const panel = document.getElementById("soundPanel");
  if (!container || !search || !panel) return;

  // The last visible element of the page: the table or the developer row (if shown)
  const last = [panel, document.getElementById("developer")].filter((el) => el && el.offsetParent !== null).pop() || panel;
  const searchStep = contentTop(container, search) - snapOffset(container, search);
  const contentBottom = contentTop(container, last) + last.offsetHeight;
  container.querySelectorAll(".snap-end").forEach((el) => el.classList.remove("snap-end"));
  last.classList.toggle("snap-end", contentBottom - searchStep > container.clientHeight + 1);

  fitSnapSpacer(container, document.getElementById("mainSnapSpacer"), search);
}

export function initMainSnap() {
  updateMainSnap();
  window.addEventListener("resize", updateMainSnap);
  window.addEventListener("orientationchange", updateMainSnap);
  window.addEventListener("load", updateMainSnap);
  if (window.ResizeObserver) {
    const layout = document.querySelector(".layout");
    if (layout) new ResizeObserver(updateMainSnap).observe(layout);
  }
}
