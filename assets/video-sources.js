/* Rendering-only enhancement for [!video] / [!video-source] callouts and bold study labels. */
(function () {
  "use strict";
  if (window.__dgVideoSources && window.__dgVideoSources.body === document.body) return;

  const videoSources = (() => {
    const module = { exports: {} };

    function parseVideoUrl(value) {
      let url;
      try { url = new URL(value); } catch { return null; }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
      const host = url.hostname.toLowerCase();
      let id;
      if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
        if (url.pathname === '/watch') id = url.searchParams.get('v');
        else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)\/?$/)?.[1];
      } else if (['youtu.be', 'www.youtu.be'].includes(host)) {
        id = url.pathname.slice(1).replace(/\/$/, '');
      }
      if (!id || !/^[\w-]{11}$/.test(id)) return null;
      const embed = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
      const time = url.searchParams.get('start') || url.searchParams.get('t') || url.hash.match(/^#t=(.+)$/)?.[1];
      if (time && /^(?:\d+|(?:\d+h)?(?:\d+m)?(?:\d+s)?)$/.test(time)) {
        const seconds = /^\d+$/.test(time)
          ? Number(time)
          : [...time.matchAll(/(\d+)([hms])/g)].reduce((n, m) => n + Number(m[1]) * ({ h: 3600, m: 60, s: 1 })[m[2]], 0);
        if (Number.isSafeInteger(seconds) && seconds > 0) embed.searchParams.set('start', String(seconds));
      }
      return { id, embedUrl: embed.href, sourceUrl: url.href };
    }

    function createVideoEnhancer(setIcon) {
      const selector = '.callout:is([data-callout="video"], [data-callout="video-source"])';
      const records = new Map();
      let nextId = 0;

      function enhance(root) {
        for (const [node, record] of records) {
          if (!node.isConnected) { record.cleanup(); records.delete(node); }
        }
        const nodes = [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];
        for (const callout of nodes) {
          const title = callout.querySelector(':scope > .callout-title');
          const link = title?.querySelector('.callout-title-inner a[href]');
          const parsed = link && parseVideoUrl(link.getAttribute('href'));
          const previous = records.get(callout);
          const signature = parsed && `${parsed.sourceUrl}\n${link.textContent}`;
          if (previous?.title === title && previous.signature === signature) continue;
          if (previous) { previous.cleanup(); records.delete(callout); }
          if (!parsed) continue;
          const doc = callout.ownerDocument;
          const originalClass = callout.className;
          const titleAttrs = ['role', 'tabindex', 'aria-expanded', 'aria-controls', 'aria-label'].map(n => [n, title.getAttribute(n)]);
          const linkTabIndex = link.getAttribute('tabindex');
          let content = callout.querySelector(':scope > .callout-content');
          const createdContent = !content;
          if (!content) { content = doc.createElement('div'); content.className = 'callout-content'; callout.append(content); }
          const contentStyle = content.getAttribute('style');
          const contentId = content.getAttribute('id');
          const contentHidden = content.hidden;
          if (!content.id) content.id = `cl-video-content-${++nextId}`;
          let icon = title.querySelector(':scope > .callout-icon');
          const createdIcon = !icon;
          if (!icon) { icon = doc.createElement('div'); icon.className = 'callout-icon'; title.prepend(icon); setIcon(icon, 'play'); }
          let fold = title.querySelector(':scope > .callout-fold');
          const createdFold = !fold;
          if (!fold) { fold = doc.createElement('div'); fold.className = 'callout-fold'; title.append(fold); setIcon(fold, 'chevron-down'); }
          const player = doc.createElement('div'); player.className = 'cl-video-player'; content.append(player);
          let expanded = callout.classList.contains('is-collapsible') && !callout.classList.contains('is-collapsed');
          callout.classList.add('is-collapsible', 'cl-video-ready');
          title.setAttribute('role', 'button'); title.tabIndex = 0;
          title.setAttribute('aria-controls', content.id);
          title.setAttribute('aria-label', `Video: ${link.textContent}`);
          link.tabIndex = -1;

          function render() {
            callout.classList.toggle('is-collapsed', !expanded);
            title.setAttribute('aria-expanded', String(expanded));
            content.hidden = !expanded;
            content.style.display = expanded ? 'block' : 'none';
            if (expanded && !player.firstChild && !content.querySelector('iframe')) {
              const iframe = doc.createElement('iframe');
              iframe.src = parsed.embedUrl; iframe.title = link.textContent;
              iframe.width = '560'; iframe.height = '315'; iframe.loading = 'lazy';
              iframe.referrerPolicy = 'strict-origin-when-cross-origin';
              iframe.allow = 'encrypted-media; picture-in-picture; fullscreen';
              iframe.allowFullscreen = true;
              player.append(iframe);
            } else if (!expanded) {
              player.replaceChildren();
            }
          }

          callout.__clVideoExpand = function () {
            if (!expanded) {
              expanded = true;
              render();
            }
          };

          function click(event) {
            if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault(); event.stopImmediatePropagation(); expanded = !expanded; render();
          }
          function keydown(event) {
            if (event.repeat || !['Enter', ' '].includes(event.key)) return;
            event.preventDefault(); event.stopImmediatePropagation(); expanded = !expanded; render();
          }
          title.addEventListener('click', click, true);
          title.addEventListener('keydown', keydown, true);
          render();
          records.set(callout, {
            signature,
            title,
            cleanup() {
              delete callout.__clVideoExpand;
              title.removeEventListener('click', click, true); title.removeEventListener('keydown', keydown, true);
              player.remove(); if (createdFold) fold.remove(); if (createdIcon) icon.remove();
              callout.className = originalClass;
              for (const [name, value] of titleAttrs) value === null ? title.removeAttribute(name) : title.setAttribute(name, value);
              linkTabIndex === null ? link.removeAttribute('tabindex') : link.setAttribute('tabindex', linkTabIndex);
              if (createdContent) content.remove();
              else {
                contentStyle === null ? content.removeAttribute('style') : content.setAttribute('style', contentStyle);
                contentId === null ? content.removeAttribute('id') : content.setAttribute('id', contentId);
                content.hidden = contentHidden;
              }
            }
          });
        }
      }
      return { enhance, destroy() { for (const record of records.values()) record.cleanup(); records.clear(); } };
    }

    module.exports = { parseVideoUrl, createVideoEnhancer };
    return module.exports;
  })();

  const studyLabels = (() => {
    const module = { exports: {} };
    const STUDY_LABEL = /^(?:questions?|exercises?|examples?)[.:]?$/i;
    function isStudyLabel(text) { return STUDY_LABEL.test(text.trim()); }
    function createStudyLabelEnhancer() {
      const marked = new Set();
      const excluded = 'pre, code, h1, h2, h3, h4, h5, h6, .callout-title, .HyperMD-codeblock, .cm-hmd-codeblock';
      function enhance(root) {
        const wanted = new Set();
        const candidates = [...(root.matches?.('strong') ? [root] : []), ...root.querySelectorAll('strong')];
        for (const strong of candidates) {
          if (!strong.closest(excluded) && isStudyLabel(strong.textContent)) wanted.add(strong);
        }
        const lines = [...(root.matches?.('.cm-line') ? [root] : []), ...root.querySelectorAll('.cm-line')];
        for (const line of lines) {
          if (line.closest(excluded)) continue;
          const walker = line.ownerDocument.createTreeWalker(line, 4);
          let text = '', nodes = new Set();
          function flush() {
            if (isStudyLabel(text)) for (const node of nodes) wanted.add(node);
            text = ''; nodes = new Set();
          }
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const span = node.parentElement?.closest('.cm-strong');
            if (!span || span.matches('.cm-formatting, .cm-formatting-strong') || span.closest(excluded)) { flush(); continue; }
            text += node.textContent; nodes.add(span);
          }
          flush();
        }
        for (const node of marked) {
          if (!node.isConnected || ((node === root || root.contains(node)) && !wanted.has(node))) {
            node.classList.remove('folio-study-label'); marked.delete(node);
          }
        }
        for (const node of wanted) { node.classList.add('folio-study-label'); marked.add(node); }
      }
      return { enhance, destroy() { for (const node of marked) node.classList.remove('folio-study-label'); marked.clear(); } };
    }
    module.exports = { isStudyLabel, createStudyLabelEnhancer };
    return module.exports;
  })();

  function renderIcon(el, name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'svg-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    if (name === 'play') {
      path.setAttribute('d', 'M6 4l14 8-14 8z');
    } else {
      path.setAttribute('d', 'M6 9l6 6 6-6');
    }
    svg.append(path);
    el.append(svg);
  }

  function init() {
    if (window.__dgVideoSources) {
      if (window.__dgVideoSources.body === document.body) return;
      window.__dgVideoSources.destroy();
    }
    let destroyed = false;
    const enhancer = videoSources.createVideoEnhancer(renderIcon);
    const labels = studyLabels.createStudyLabelEnhancer();
    const enhance = () => {
      if (destroyed || !document.body) return;
      enhancer.enhance(document.body);
      labels.enhance(document.body);
    };
    enhance();
    let pending = false;
    const observer = new MutationObserver(() => {
      if (destroyed || pending) return;
      pending = true;
      queueMicrotask(() => {
        pending = false;
        if (!destroyed) enhance();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      enhancer.destroy();
      labels.destroy();
      window.removeEventListener('pagehide', onPageHide);
      delete window.__dgVideoSources;
    }

    function onPageHide(event) {
      if (!event.persisted) destroy();
    }

    window.__dgVideoSources = { body: document.body, enhance, destroy };
    window.addEventListener('pagehide', onPageHide);
  }

  if (document.readyState === 'complete') init();
  else window.addEventListener('load', init, { once: true });
})();
