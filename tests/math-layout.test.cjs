const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { findChrome } = require('./find-chrome.cjs');
const { normalizeDisplayMathLayout } = require('../lib/display-math-layout.cjs');
const hooks = require('../index');
const MarkdownIt = require('markdown-it');

const chrome = findChrome();

test('display math adapts Obsidian syntax without breaking tables, lists, fences, or prose', () => {
  const source = "Before $$ab+I=a'b'+I$$ &\n$$(a+b)+I=(a'+b')+I$$";
  const md = new MarkdownIt();
  require('markdown-it-mathjax3')(md);
  hooks.setupMarkdown(md, { settings: { renderEasyTikz: false } });
  const html = md.render(source);
  assert.equal((html.match(/display="true"/g) || []).length, 2);
  assert(!html.includes('data-mjx-error'));
  assert(html.includes('Before'));
  assert(html.includes('&amp;'));

  for (const s of [
    '```md\nBefore $$x$$ after\n```',
    '> ~~~tex\n> $$x$$ &\n> ~~~',
    'Use `$$x$$` in code.',
    '    code $$x$$ after',
    '>     indented code $$x$$ after',
    'Use $x$ in prose.',
    '$$\nx+y\n$$',
    '> $$x$$',
    'Before $$unclosed',
    '| Col A | Col B |\n| --- | --- |\n| x | $$a+b$$ |'
  ]) {
    assert.equal(normalizeDisplayMathLayout(s), s);
  }

  // Table stays intact
  const tableHtml = md.render('| Col A | Col B |\n| --- | --- |\n| x | $$a+b$$ |');
  assert(tableHtml.includes('<table>') && tableHtml.includes('<td>x</td>') && !tableHtml.includes('<p>|</p>'));

  // List item stays inside single <ul><li>
  const listHtml = md.render('- Item $$a+b$$ continues');
  assert(listHtml.startsWith('<ul>\n<li>Item') && listHtml.includes('display="true"') && listHtml.includes('continues</li>'));

  // Backtick info string containing backtick is not treated as a code fence
  const backtickRes = normalizeDisplayMathLayout('```foo`bar\nBefore $$x$$ after');
  assert(backtickRes.includes('\n$$x$$\n'));

  assert(normalizeDisplayMathLayout('> > Before $$x$$ after\r\n').includes('> > $$x$$\r\n'));
  assert.equal(source, "Before $$ab+I=a'b'+I$$ &\n$$(a+b)+I=(a'+b')+I$$");
});

test('only oversized inline formulae scroll with bundled CSS and double-init stays clean', { skip: !chrome && 'Chrome/Chromium not found' }, async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const css = fs.readFileSync(path.join(__dirname, '../styles/study-video-math.css'), 'utf8');
    const script = fs.readFileSync(path.join(__dirname, '../assets/math-layout.js'), 'utf8');
    await page.setContent(`<style>${css}</style><main class="content" style="width:300px"><p><mjx-container id="short"><svg width="30" height="24"></svg></mjx-container> prose <mjx-container id="long"><svg width="450" height="80"></svg></mjx-container></p></main>`);
    const before = await page.locator('p').innerHTML();
    await page.addScriptTag({ content: script });
    // Re-inject script to verify idempotency (no stuck attributes after widening)
    await page.addScriptTag({ content: script });
    await page.waitForFunction(() => document.querySelector('#long').classList.contains('folio-inline-math-scroll'));
    assert.equal(await page.locator('#short').getAttribute('tabindex'), null);
    assert.equal(await page.locator('#long').getAttribute('tabindex'), '0');
    assert.equal(await page.locator('#long').getAttribute('role'), 'group');
    assert(await page.locator('#long').evaluate(e => e.scrollWidth > e.clientWidth));
    await page.locator('main').evaluate(e => { e.style.width = '600px'; });
    await page.waitForFunction(() => !document.querySelector('#long').classList.contains('folio-inline-math-scroll'));
    assert.equal(await page.locator('#long').getAttribute('tabindex'), null, 'tabindex cleaned up after widen even with double-init');
    assert.equal(await page.locator('#long').getAttribute('aria-label'), null, 'aria-label cleaned up after widen even with double-init');
    assert.equal(await page.locator('p').innerHTML(), before);
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<aside id="tooltip-content" style="width:240px"><p><mjx-container><svg width="400" height="24"></svg></mjx-container></p></aside>'));
    await page.waitForFunction(() => document.querySelector('#tooltip-content .folio-inline-math-scroll'));
  } finally {
    await browser.close();
  }
});
