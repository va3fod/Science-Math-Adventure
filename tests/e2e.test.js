import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageUrl = 'file://' + path.join(root, 'index.html');
const shotDir = path.join(root, 'screenshots');
const artifactDir = '/opt/cursor/artifacts';
let browser, page;

function saveShot(name) {
  return async () => {
    fs.mkdirSync(shotDir, { recursive: true });
    fs.mkdirSync(artifactDir, { recursive: true });
    const repoPath = path.join(shotDir, name);
    const artPath = path.join(artifactDir, name);
    await page.screenshot({ path: repoPath, fullPage: false });
    fs.copyFileSync(repoPath, artPath);
  };
}

async function start() {
  await page.context().clearCookies();
  await page.goto(pageUrl);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => {
    const m = document.getElementById('name-modal');
    return m && m.style.display === 'block' && window.SMA;
  });
  await page.fill('#name-input', 'Alex');
  await page.click('#name-start');
  await page.waitForFunction(() => document.getElementById('name-modal').style.display !== 'block');
}

async function settle() {
  await page.waitForFunction(() => {
    const toast = document.getElementById('toast');
    const toastGone = !toast || toast.style.display !== 'block';
    return toastGone && !document.querySelector('#fx-layer .fx');
  }, null, { timeout: 6000 });
}

async function answerCurrent() {
  await page.evaluate(() => {
    const q = SMA.currentQuestion();
    if (!q) throw new Error('no question');
    if (q.type === 'num') {
      document.getElementById('answer-input').value = String(q.a);
      document.getElementById('check-btn').click();
    } else {
      const buttons = [...document.querySelectorAll('.choices button')];
      const match = buttons.find(btn => String(q.options[+btn.dataset.i]) === String(q.a));
      if (!match) throw new Error('choice missing for ' + q.a);
      match.click();
    }
  });
  await page.waitForFunction(() => {
    const f = document.getElementById('feedback');
    return f && f.className === 'correct';
  });
  await page.evaluate(() => SMA.cancelAutoNext());
}

describe('end to end', { concurrency: 1 }, () => {
  before(async () => {
    browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
    page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', err => { throw err; });
  });
  after(async () => { if (browser) await browser.close(); });

  test('a player can open Geometry and answer a diagram question', async () => {
    await start();
    const welcome = await page.textContent('#app-content');
    assert.match(welcome, /Answered questions do not come back/);
    assert.match(welcome, /Geometry/);
    assert.match(await page.textContent('header'), /V2\.5\.0/);
    await page.click('button[data-topic="geo2d"]');
    await page.waitForSelector('#lvl-badge');
    assert.match(await page.textContent('#lvl-badge'), /Level: Easy/);
    assert.match(await page.textContent('#app-content'), /Triangle|Radius|symmetry|Pentagon/i);
    await page.click('#go-practice');
    let sawDiagram = false;
    for (let i = 0; i < 20; i++) {
      await page.waitForSelector('.problem-area');
      if (await page.locator('.geo-svg').count()) { sawDiagram = true; break; }
      await answerCurrent();
      await page.click('#next-problem');
    }
    assert.equal(sawDiagram, true);
    await settle();
    await page.locator('.geo-svg').scrollIntoViewIfNeeded();
    await saveShot('geometry-light-phone.png')();
    await page.click('#theme-btn');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
    await settle();
    await page.locator('.geo-svg').scrollIntoViewIfNeeded();
    await saveShot('geometry-dark-phone.png')();
    await answerCurrent();
    assert.match(await page.textContent('#feedback'), /Awesome|Great|got it|Super|Woohoo|Brilliant/);
  });

  test('three correct answers show the level-up message and badge', async () => {
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    if (theme !== 'light') {
      await page.click('#theme-btn');
      await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light');
    }
    await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.difficulty.basicAddition = 1;
      SMA.save();
    });
    await page.click('button[data-topic="basicAddition"]');
    await page.click('#go-practice');
    for (let i = 0; i < 3; i++) {
      await page.waitForSelector('#answer-input');
      await answerCurrent();
      if (i < 2) await page.click('#next-problem');
    }
    await page.waitForFunction(() => {
      const el = document.getElementById('level-change');
      return el && /Wonderful! You moved up to Intermediate/.test(el.textContent);
    });
    assert.match(await page.textContent('#lvl-badge'), /Intermediate/);
    await settle();
    await page.locator('#level-change').scrollIntoViewIfNeeded();
    assert.match(await page.textContent('#level-change'), /Wonderful! You moved up to Intermediate/);
    await saveShot('level-up-phone.png')();
  });

  test('an exhausted shapes pool shows the friendly message', async () => {
    await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.difficulty.shapes = 1;
      for (let i = 0; i < 30; i++) {
        const q = SMA.generateUnique('shapes', SMA.TOPIC_MAP.shapes.gen);
        if (!q || q.exhausted) break;
        SMA.commitQuestion('shapes', q);
      }
    });
    await page.click('button[data-topic="shapes"]');
    await page.click('#go-practice');
    await page.waitForSelector('.exhausted h3');
    assert.equal(await page.textContent('.exhausted h3'), "You've answered every question here! No more questions");
    assert.match(await page.textContent('.exhausted'), /Try Intermediate/);
    assert.match(await page.textContent('#exhaust-sections'), /Pick another section/);
    await page.click('#exhaust-sections');
    await page.waitForFunction(() => /Welcome/.test(document.getElementById('app-content').textContent));
  });

  test('settings reset asks for RESET and then clears the level', async () => {
    await page.evaluate(() => {
      SMA.state.difficulty.geo3d = 3;
      SMA.commitQuestion('geo3d', { type: 'num', a: 6, q: 'faces', sig: 'id:geo3d-001', pool: 'fixed', level: 1, id: 'geo3d-001' });
      SMA.state.score = 9;
    });
    await page.click('#settings-btn');
    await page.waitForFunction(() => document.getElementById('settings-modal').style.display === 'block');
    await page.fill('#reset-confirm', 'nope');
    await page.click('#reset-progress-btn');
    assert.match(await page.textContent('#reset-error'), /RESET/);
    assert.equal(await page.evaluate(() => SMA.getLevel('geo3d')), 3);
    await page.fill('#reset-confirm', 'reset');
    await page.click('#reset-progress-btn');
    await page.waitForFunction(() => document.getElementById('settings-modal').style.display !== 'block');
    const after = await page.evaluate(() => ({
      level: SMA.getLevel('geo3d'),
      score: SMA.state.score,
      name: SMA.state.playerName,
      answered: !SMA.state.answered.geo3d
    }));
    assert.equal(after.level, 1);
    assert.equal(after.score, 9);
    assert.equal(after.name, 'Alex');
    assert.equal(after.answered, true);
  });

  test('about keeps the credit and the Interac sentence', async () => {
    await page.click('#about-btn');
    await page.waitForSelector('#about-modal[style*="block"], #about-modal');
    await page.waitForFunction(() => document.getElementById('about-modal').style.display === 'block');
    const text = await page.textContent('#about-modal');
    assert.match(text, /Version 2\.5\.0/);
    assert.match(text, /Made by Val, VA3FOD/);
    assert.match(text, /If you enjoy it, you can send a tip by Interac e-Transfer to aschiuta@gmail.com/);
    await page.click('#about-close');
  });

  test('sound, theme, and the Chain Reaction Lab still open', async () => {
    const before = await page.textContent('#sound-btn');
    await page.click('#sound-btn');
    const muted = await page.textContent('#sound-btn');
    assert.notEqual(before, muted);
    await page.click('#sound-btn');
    await page.click('#lab-btn');
    await page.waitForSelector('.lab h3');
    assert.match(await page.textContent('.lab h3'), /Chain Reaction Lab/);
    assert.ok(await page.locator('.lab-card').count() >= 9);
  });
});
