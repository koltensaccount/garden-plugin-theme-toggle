const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const renderer = require('./lib/easy-tikz-renderer.cjs');
const { displayMathLayout } = require('./lib/display-math-layout.cjs');
const generated = new Map();
const FORMAT = 'easy-tikz-4.6.0-garden-endpoints-show-compat-1';

// Older editor-generated blocks can contain a bare `show` before the real
// viewport directive. It carries no ranges; preserve the explicit bounds and
// reject bare show everywhere else rather than hiding actual chart errors.
function chartSourceForExport(source) {
  const lines = source.split(/\r?\n/);
  const bounds = lines.findIndex(line => /^\s*show\s+[xyz]\s+from\s+/i.test(line));
  if (bounds < 0) return source;
  return lines.filter((line, index) => !(index < bounds && /^\s*show\s*$/i.test(line))).join('\n');
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function chartAltText(source) {
  const trimmed = String(source || '').trim();
  if (trimmed.startsWith('{')) {
    try {
      const data = JSON.parse(trimmed);
      if (typeof data.title === 'string' && data.title.trim()) return `Graph: ${data.title.trim()}`;
      const expr = Array.isArray(data.functions) && data.functions[0] && data.functions[0].expression;
      if (typeof expr === 'string' && expr.trim()) return `Graph of ${expr.trim()}`;
    } catch (_) {}
    return 'Graph';
  }
  const titleMatch = trimmed.match(/^\s*title\s+(.+)$/im);
  if (titleMatch && titleMatch[1].trim()) return `Graph: ${titleMatch[1].trim()}`;
  const plotMatch = trimmed.match(/^\s*plot\s+(.+?)(?:\s+for\s+|\s+in\s+|\s*\||$)/im);
  if (plotMatch && plotMatch[1].trim()) return `Graph of ${plotMatch[1].trim()}`;
  return 'Graph';
}

module.exports = {
  setupEleventy(config, context) {
    const settings = (context && context.settings) || {};
    if (settings.renderEasyTikz === false) return;
    config.on('eleventy.before', async () => {
      generated.clear();
      await renderer.prepare();
    });
    config.on('eleventy.after', ({ dir }) => {
      const output = path.resolve(dir.output, 'img', 'appearance-tikz');
      if (!generated.size) return;
      fs.mkdirSync(output, { recursive: true });
      for (const [name, file] of generated) fs.copyFileSync(file, path.join(output, name));
    });
  },
  setupMarkdown(md, context) {
    const settings = (context && context.settings) || {};
    md.use(require('./lib/adaptive-svg.cjs').adaptiveSvg);
    md.use(displayMathLayout);
    if (settings.renderEasyTikz === false) return;
    const original = md.renderer.rules.fence || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
    const rawScale = Number(settings.tikzScale);
    const scale = Number.isFinite(rawScale) && rawScale >= 2 && rawScale <= 4 ? rawScale : 4;
    md.renderer.rules.fence = function (tokens, index, options, env, self) {
      const token = tokens[index];
      const language = (token.info || '').trim().split(/\s+/)[0].toLowerCase();
      if (language !== 'easy-tikz' && !(language === 'tikz' && token.content.trim().startsWith('{'))) {
        return original(tokens, index, options, env, self);
      }
      // The editor can leave an empty chart containing only its initial show command.
      if (/^\s*(?:show\s*)?$/i.test(token.content)) return '';
      const chartSource = chartSourceForExport(token.content);
      const key = crypto.createHash('sha256').update(JSON.stringify([FORMAT, scale, token.content])).digest('hex');
      const cache = path.resolve('.cache', 'dg-appearance-tikz');
      fs.mkdirSync(cache, { recursive: true });
      let width, height;
      for (const mode of ['light', 'dark']) {
        const name = `${key}-${mode}.png`;
        const file = path.join(cache, name);
        const metadata = file + '.json';
        let dimensions;
        if (fs.existsSync(file) && fs.existsSync(metadata)) {
          try {
            dimensions = JSON.parse(fs.readFileSync(metadata, 'utf8'));
            const image = fs.readFileSync(file);
            const valid = [dimensions.width, dimensions.height].every(n => Number.isFinite(n) && n > 0 && n <= 2400);
            const hash = crypto.createHash('sha256').update(image).digest('hex');
            if (image.length < 33 || image.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || !valid || hash !== dimensions.pngHash) dimensions = null;
          } catch (_) { dimensions = null; }
        }
        if (!dimensions) {
          try {
            const result = renderer.render(chartSource, mode === 'dark', scale);
            dimensions = { width: result.width, height: result.height, pngHash: crypto.createHash('sha256').update(result.png).digest('hex') };
            // Rename completed writes so an interrupted build cannot cache a partial image.
            fs.writeFileSync(file + '.tmp', result.png); fs.renameSync(file + '.tmp', file);
            fs.writeFileSync(metadata + '.tmp', JSON.stringify(dimensions)); fs.renameSync(metadata + '.tmp', metadata);
          } catch (error) {
            throw new Error(`[Appearance & Reading] Easy TikZ export failed in ${env?.page?.inputPath || 'a note'}: ${error.message}`);
          }
        }
        width = dimensions.width; height = dimensions.height;
        generated.set(name, file);
      }
      const alt = escapeAttr(chartAltText(chartSource));
      return `<figure class="dg-tikz-graph"><img class="dg-tikz-light" src="/img/appearance-tikz/${key}-light.png" alt="${alt}" width="${width}" height="${height}" loading="lazy" decoding="async"><img class="dg-tikz-dark" src="/img/appearance-tikz/${key}-dark.png" alt="${alt}" width="${width}" height="${height}" loading="lazy" decoding="async"></figure>\n`;
    };
  },
};
