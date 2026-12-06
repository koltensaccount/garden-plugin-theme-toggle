/* Long inline formulae keep natural math sizing and scroll only when necessary.
   Obsidian already owns its MathJax layout; this adapts the garden's SVG output. */
(function () {
  "use strict";
  if (window.__dgMathLayout && window.__dgMathLayout.body === document.body) return;

  const BLOCK_SELECTOR = 'p, li, td, th, dd, dt, figcaption, .callout-title-inner, .callout-content, h1, h2, h3, h4, h5, h6';

  function init() {
    if (window.__dgMathLayout) {
      if (window.__dgMathLayout.body === document.body) return;
      window.__dgMathLayout.destroy();
    }
    let destroyed = false;
    const observed = new Set();
    const measured = new WeakSet();
    const originals = new WeakMap();

    function fit(block) {
      if (destroyed) return;
      if (!block.isConnected) {
        resize.unobserve(block);
        observed.delete(block);
        return;
      }
      // Phase 1: Batch all layout reads before any DOM writes.
      const style = getComputedStyle(block);
      const available = block.clientWidth - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0);
      const mathNodes = Array.from(block.querySelectorAll('mjx-container:not([display="true"])'));
      const measurements = mathNodes.map(math => {
        const graphic = math.querySelector('svg, mjx-math');
        const wide = Boolean(available > 0 && graphic && graphic.getBoundingClientRect().width > available + 1);
        return { math, wide };
      });

      // Phase 2: Apply DOM updates.
      for (const { math, wide } of measurements) {
        measured.add(math);
        if (wide && !originals.has(math)) {
          originals.set(math, {
            tabindex: math.getAttribute('tabindex'),
            role: math.getAttribute('role'),
            label: math.getAttribute('aria-label')
          });
        }
        math.classList.toggle('folio-inline-math-scroll', wide);
        if (math.getAttribute('class') === '') math.removeAttribute('class');
        if (wide) {
          const before = originals.get(math);
          math.setAttribute('tabindex', '0');
          if (!before.role) math.setAttribute('role', 'group');
          const baseLabel = before.label ? `${before.label}, scrollable equation` : 'Scrollable equation';
          math.setAttribute('aria-label', baseLabel);
        } else if (originals.has(math)) {
          const before = originals.get(math);
          for (const [name, value] of [['tabindex', before.tabindex], ['role', before.role], ['aria-label', before.label]]) {
            if (value === null) math.removeAttribute(name);
            else math.setAttribute(name, value);
          }
          originals.delete(math);
        }
      }
    }

    const resize = new ResizeObserver(entries => {
      if (destroyed) return;
      for (const entry of entries) fit(entry.target);
    });

    function scan() {
      if (destroyed) return;
      for (const block of observed) {
        if (!block.isConnected) {
          resize.unobserve(block);
          observed.delete(block);
        }
      }
      const blocksToFit = new Set();
      for (const math of document.querySelectorAll('mjx-container:not([display="true"])')) {
        const block = math.closest(BLOCK_SELECTOR);
        if (!block) continue;
        if (!observed.has(block)) {
          observed.add(block);
          resize.observe(block);
          blocksToFit.add(block);
        } else if (!measured.has(math)) {
          blocksToFit.add(block);
        }
      }
      for (const block of blocksToFit) fit(block);
    }

    scan();
    let pending = false;
    const mutations = new MutationObserver(() => {
      if (destroyed || pending) return;
      pending = true;
      queueMicrotask(() => {
        pending = false;
        if (!destroyed) scan();
      });
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (destroyed) return;
        for (const block of observed) fit(block);
      });
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      mutations.disconnect();
      resize.disconnect();
      observed.clear();
      window.removeEventListener('pagehide', onPageHide);
      delete window.__dgMathLayout;
    }

    function onPageHide(event) {
      if (!event.persisted) destroy();
    }

    window.__dgMathLayout = { body: document.body, scan, destroy };
    window.addEventListener('pagehide', onPageHide);
  }

  if (document.readyState === 'complete') init();
  else window.addEventListener('load', init, { once: true });
})();
