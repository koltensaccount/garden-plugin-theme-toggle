// Keep SVG media queries in their own document. Inline SVG :root selectors
// otherwise target the page, and prefers-color-scheme follows the OS.
function isolateAdaptiveSvg(html) {
  return html.replace(/(?:<\?xml[^>]*>\s*)?(?:<!DOCTYPE svg[^>]*>\s*)?<svg\b[\s\S]*?<\/svg>/gi, svg => {
    if (!/prefers-color-scheme\s*:/i.test(svg)) return svg;
    const source = svg.replace(/^[\s\S]*?(?=<svg\b)/i, '');
    const width = source.match(/\bwidth="([\d.]+)(px|pt)?"/i);
    const size = width ? ` style="width:${width[1]}${width[2] || 'px'};max-width:100%;height:auto"` : '';
    return `<img class="dg-adaptive-svg" src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}" alt=""${size}>`;
  });
}

function adaptiveSvg(md) {
  const render = md.render;
  md.render = function (...args) {
    return isolateAdaptiveSvg(render.apply(this, args));
  };
}

module.exports = { adaptiveSvg, isolateAdaptiveSvg };
