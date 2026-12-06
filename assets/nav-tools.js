(function () {
  "use strict";
  if (window.DGNavTools) return;
  var rafId = 0;
  var observing = false;
  var destroyed = false;
  var observer = null;
  var observedNav = null;
  var observedWrapper = null;

  function updateLayout() {
    rafId = 0;
    if (destroyed) return;
    var nav = document.querySelector(".filetree-sidebar");
    var footer = document.querySelector(".dg-nav-tools-footer");
    if (!footer) return;
    var wrapper = nav && nav.closest(".filetree-wrapper");
    var rect = wrapper && wrapper.getBoundingClientRect();
    var hidden =
      !nav ||
      !rect ||
      !rect.width ||
      !rect.height ||
      rect.right <= 0 ||
      rect.left >= innerWidth ||
      getComputedStyle(wrapper).visibility === "hidden" ||
      document.body.classList.contains("dg-rp-left-closed");
    var parent = hidden ? document.body : nav;
    if (footer.parentNode !== parent) parent.appendChild(footer);
    footer.classList.toggle("dg-nav-tools-fallback", hidden);
  }

  function schedule() {
    if (destroyed || rafId) return;
    rafId = requestAnimationFrame(updateLayout);
  }

  function observeNavTargets(nav) {
    if (!observer || !nav) return;
    if (nav !== observedNav) {
      observedNav = nav;
      observer.observe(nav, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
    }
    var wrapper = nav.closest(".filetree-wrapper");
    if (wrapper && wrapper !== observedWrapper) {
      observedWrapper = wrapper;
      observer.observe(wrapper, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
    }
  }

  function onPageHide(event) {
    if (!event.persisted && window.DGNavTools && typeof window.DGNavTools.destroy === "function") {
      window.DGNavTools.destroy();
    }
  }

  window.DGNavTools = {
    version: 1,
    mount: function (id, control) {
      destroyed = false;
      var existing = document.getElementById(id);
      if (existing) return existing;
      var nav = document.querySelector(".filetree-sidebar");
      var footer;
      if (nav) {
        nav.classList.add("dg-nav-tools");
        var content = nav.querySelector(":scope > .dg-nav-tools-content");
        if (!content) {
          content = document.createElement("div");
          content.className = "dg-nav-tools-content";
          while (nav.firstChild) content.appendChild(nav.firstChild);
          nav.appendChild(content);
        }
        footer = document.querySelector(".dg-nav-tools-footer");
        if (!footer) {
          footer = document.createElement("div");
          footer.className = "dg-nav-tools-footer";
          nav.appendChild(footer);
        }
      } else {
        footer = document.querySelector(".dg-nav-tools-fallback");
        if (!footer) {
          footer = document.createElement("div");
          footer.className = "dg-nav-tools-footer dg-nav-tools-fallback";
          document.body.appendChild(footer);
        }
      }
      control.id = id;
      footer.appendChild(control);
      if (!observing) {
        observing = true;
        window.addEventListener("resize", schedule, { passive: true });
        window.addEventListener("pagehide", onPageHide);
        observer = new MutationObserver(schedule);
        observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
      }
      observeNavTargets(nav);
      schedule();
      return control;
    },
    destroy: function () {
      destroyed = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (observing) {
        window.removeEventListener("resize", schedule);
        window.removeEventListener("pagehide", onPageHide);
        observing = false;
      }
      observedNav = null;
      observedWrapper = null;
    }
  };
})();
