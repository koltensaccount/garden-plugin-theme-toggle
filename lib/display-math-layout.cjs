/** Adapt Obsidian's same-line display equations to markdown-it block syntax.
 * Only the build input changes. Preserve TeX, surrounding prose, quote depth,
 * tables, lists, reference IDs, fenced examples and inline code exactly.
 */
function isTableRow(content) {
  if (/^\|/.test(content)) return true;
  const stripped = content.replace(/(`+)[\s\S]*?\1(?!`)|\\.|\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, '');
  return /(?:^|[ \t])\|(?:[ \t]|$)|\|[ \t]*$/.test(stripped);
}

function normalizeDisplayMathLayout(source) {
  const nl = source.includes('\r\n') ? '\r\n' : '\n';
  let fence = null;
  let inDisplay = false;
  return source.split(/\r?\n/).map(line => {
    const quoteMatch = line.match(/^((?: {0,3}>[ \t]?)*)(.*)$/);
    const quotePrefix = quoteMatch[1];
    const rest = quoteMatch[2];
    // Indented code block (4+ spaces or tab), both at top level and inside blockquotes.
    if (/^(?: {4}|\t)/.test(rest)) return line;
    const indentMatch = rest.match(/^([ \t]*)(.*)$/);
    const prefix = quotePrefix + indentMatch[1];
    const content = indentMatch[2];

    const marker = content.match(/^(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        fence = null;
      }
      return line;
    }
    if (marker) {
      // CommonMark forbids backticks in the info string of a backtick code fence.
      if (!(marker[1][0] === '`' && marker[2].includes('`'))) {
        fence = marker[1];
        return line;
      }
    }

    // Protect inline-code runs and escaped dollars before collecting delimiters.
    const delimiters = [];
    const tokens = /(`+)[\s\S]*?\1(?!`)|\\.|\$\$/g;
    for (const m of content.matchAll(tokens)) {
      if (m[0] === '$$') delimiters.push(m.index);
    }
    if (inDisplay) {
      if (delimiters.length % 2) inDisplay = false;
      return line;
    }
    if (delimiters.length % 2) {
      inDisplay = true;
      return line;
    }
    if (!delimiters.length) return line;

    // Never split Markdown pipe table rows.
    if (isTableRow(content)) return line;

    // Already standalone display blocks need no adaptation.
    if (
      delimiters.length === 2 &&
      !content.slice(0, delimiters[0]).trim() &&
      !content.slice(delimiters[1] + 2).trim()
    ) {
      return line;
    }

    // Preserve list item continuation indentation without inserting unindented blank lines.
    const listMatch = content.match(/^((?:[-+*]|\d{1,9}[.)])[ \t]+)(.*)$/);
    if (listMatch) {
      const listMarker = listMatch[1];
      const itemBody = listMatch[2];
      const itemDelimiters = [];
      for (const m of itemBody.matchAll(tokens)) {
        if (m[0] === '$$') itemDelimiters.push(m.index);
      }
      if (!itemDelimiters.length || itemDelimiters.length % 2) return line;
      const contPrefix = prefix + ' '.repeat(listMarker.length);
      const pieces = [];
      let from = 0;
      let firstLine = true;
      for (let i = 0; i < itemDelimiters.length; i += 2) {
        const start = itemDelimiters[i];
        const end = itemDelimiters[i + 1] + 2;
        const prose = itemBody.slice(from, start);
        if (prose.trim()) {
          pieces.push((firstLine ? prefix + listMarker : contPrefix) + prose);
          firstLine = false;
        }
        pieces.push((firstLine ? prefix + listMarker : contPrefix) + itemBody.slice(start, end));
        firstLine = false;
        from = end;
      }
      if (itemBody.slice(from).trim()) {
        pieces.push(contPrefix + itemBody.slice(from).trimStart());
      }
      return pieces.join(nl);
    }

    const pieces = [];
    let from = 0;
    for (let i = 0; i < delimiters.length; i += 2) {
      const start = delimiters[i];
      const end = delimiters[i + 1] + 2;
      const prose = content.slice(from, start);
      if (prose.trim()) pieces.push(prefix + prose);
      pieces.push(prefix, prefix + content.slice(start, end), prefix);
      from = end;
    }
    if (content.slice(from).trim()) pieces.push(prefix + content.slice(from));
    return pieces.join(nl);
  }).join(nl);
}

function displayMathLayout(md) {
  md.core.ruler.before('block', 'display-math-layout', state => {
    state.src = normalizeDisplayMathLayout(state.src);
  });
}

module.exports = { displayMathLayout, normalizeDisplayMathLayout };
