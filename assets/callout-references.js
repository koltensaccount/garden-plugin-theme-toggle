(function () {
  "use strict";
  if (window.__dgCalloutReferences) return;

  function revealTargetCallout(hash) {
    if (!hash || hash.length < 2) return;
    try {
      var id = decodeURIComponent(hash.slice(1));
      var target = document.getElementById(id);
      if (!target) return;

      var node = target;
      while (node && node !== document.documentElement) {
        if (node.tagName === "DETAILS" && !node.open) {
          node.open = true;
        }
        if (node.classList && node.classList.contains("callout") && node.classList.contains("is-collapsed")) {
          if (typeof node.__clVideoExpand === "function") {
            node.__clVideoExpand();
          } else {
            node.classList.remove("is-collapsed");
          }
        }
        node = node.parentElement;
      }
    } catch (_) {}
  }

  function onHash() {
    revealTargetCallout(location.hash);
  }

  function onClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var link = target.closest("a[href*='#']");
    if (!link) return;
    if (link.getAttribute("target") === "_blank" || link.hasAttribute("download")) return;
    var href = link.getAttribute("href");
    if (!href) return;
    try {
      var url = new URL(href, location.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.hash) {
        revealTargetCallout(url.hash);
      }
    } catch (_) {}
  }

  function destroy() {
    window.removeEventListener("hashchange", onHash);
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("pagehide", onPageHide);
    delete window.__dgCalloutReferences;
  }

  function onPageHide(event) {
    if (!event.persisted) destroy();
  }

  window.__dgCalloutReferences = { reveal: revealTargetCallout, destroy: destroy };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onHash, { once: true });
  } else {
    onHash();
  }

  window.addEventListener("hashchange", onHash);
  document.addEventListener("click", onClick, true);
  window.addEventListener("pagehide", onPageHide);
})();
