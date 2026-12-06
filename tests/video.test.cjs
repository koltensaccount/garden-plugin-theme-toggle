const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { findChrome } = require('./find-chrome.cjs');

const script = fs.readFileSync(path.join(__dirname, '../assets/video-sources.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../styles/study-video-math.css'), 'utf8');
const chrome = findChrome();

test('one-line garden videos fold accessibly, render distinct icons, fit 375px without overflow, and are idempotent', { skip: !chrome && 'Chrome/Chromium not found' }, async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    let requests = 0;
    await page.route('**/*', route => { requests++; return route.abort(); });
    await page.setContent(`<style>${css}</style><div class="callout" data-callout="video"><div class="callout-title"><div class="callout-title-inner"><a href="https://youtu.be/SfIQ6fLk6co/?t=30">Lecture title</a></div></div></div>`);
    await page.addScriptTag({ content: script });
    // Re-inject to verify idempotency
    await page.addScriptTag({ content: script });
    const title = page.getByRole('button', { name: 'Video: Lecture title' });
    await title.waitFor();
    assert.equal(await page.locator('.cl-video-player').count(), 1, 'Double-init does not duplicate .cl-video-player');
    assert.equal(await title.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('iframe').count(), 0);
    assert.equal(requests, 0);

    // Distinct play icon vs chevron-down fold icon
    const iconPaths = await page.evaluate(() => ({
      play: document.querySelector('.callout-icon path')?.getAttribute('d'),
      fold: document.querySelector('.callout-fold path')?.getAttribute('d')
    }));
    assert.notEqual(iconPaths.play, iconPaths.fold, 'Play icon must differ from chevron-down fold icon');

    // Coexistence with garden's native bubble handler
    await title.evaluate(el => el.addEventListener('click', () => el.closest('.callout').classList.toggle('is-collapsed')));
    await title.click();
    assert.equal(await title.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/SfIQ6fLk6co?start=30');
    assert.equal(await page.locator('.callout.is-collapsed').count(), 0);

    // Responsive iframe must not overflow 375px viewport
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Expanded video does not overflow 375px viewport');

    // Held key repeat is ignored
    await title.focus();
    await title.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true })));
    assert.equal(await title.getAttribute('aria-expanded'), 'true', 'Key repeat does not toggle video');

    await page.keyboard.press('Space');
    assert.equal(await title.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('iframe').count(), 0);

    // Dynamically added pane content
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div class="callout" data-callout="video"><div class="callout-title"><div class="callout-title-inner"><a href="https://youtu.be/Ppblm9W51ac">New pane</a></div></div></div>'));
    await page.getByRole('button', { name: 'Video: New pane' }).waitFor();
    assert.equal(await page.locator('.cl-video-ready').count(), 2);
    assert.equal(await page.locator('iframe').count(), 0);
  } finally {
    await browser.close();
  }
});
