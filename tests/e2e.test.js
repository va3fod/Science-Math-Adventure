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
    try { fs.mkdirSync(artifactDir, { recursive: true }); } catch (e) { /* optional */ }
    const repoPath = path.join(shotDir, name);
    await page.screenshot({ path: repoPath, fullPage: false });
    try { fs.copyFileSync(repoPath, path.join(artifactDir, name)); } catch (e) { /* artifacts dir is optional */ }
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
  // Default Young Explorer (ages ~6–8); tests can switch bands later.
  await page.check('input[name="age-band"][value="younger"]');
  await page.click('#name-start');
  await page.waitForFunction(() => document.getElementById('name-modal').style.display !== 'block');
  // First visit shows a short onboarding; continue to the welcome screen.
  const onboard = page.locator('#onboard-go');
  if (await onboard.count()) {
    await onboard.click();
    await page.waitForFunction(() => {
      const t = document.getElementById('app-content').textContent || '';
      return /Hi,|tap a section|Young Explorer|Big Explorer/.test(t) && !document.getElementById('onboard-go');
    });
  }
}

async function settle() {
  await page.waitForFunction(() => {
    const toast = document.getElementById('toast');
    const toastGone = !toast || toast.style.display !== 'block';
    return toastGone && !document.querySelector('#fx-layer .fx');
  }, null, { timeout: 6000 });
}

async function openTopic(id) {
  await page.evaluate(tid => {
    const btn = document.querySelector(`#topic-nav button[data-topic="${tid}"]`);
    if (!btn) throw new Error('missing topic ' + tid);
    const details = btn.closest('details');
    if (details) details.open = true;
  }, id);
  await page.locator(`#topic-nav button[data-topic="${id}"]`).click();
}

async function setTheme(theme) {
  await page.evaluate(t => { SMA.applyTheme(t, true); }, theme);
  await page.waitForFunction(t => document.documentElement.getAttribute('data-theme') === t, theme);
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
    assert.match(welcome, /Choose your adventure|Young Explorer/);
    assert.match(await page.textContent('header'), /V2\.7\.0/);
    await openTopic('geo2d');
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
    await setTheme('dark');
    await settle();
    await page.locator('.geo-svg').scrollIntoViewIfNeeded();
    await saveShot('geometry-dark-phone.png')();
    await answerCurrent();
    assert.match(await page.textContent('#feedback'), /Awesome|Great|got it|Super|Woohoo|Brilliant/);
  });

  test('three correct answers show the level-up message and badge', async () => {
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    if (theme !== 'light') await setTheme('light');
    await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.difficulty.basicAddition = 1;
      SMA.save();
    });
    await openTopic('basicAddition');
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

  test('an exhausted 2D Shapes pool shows the friendly message', async () => {
    await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.difficulty.geo2d = 1;
      for (let i = 0; i < 3000; i++) {
        const q = SMA.generateUnique('geo2d', SMA.TOPIC_MAP.geo2d.gen);
        if (!q || q.exhausted) break;
        SMA.commitQuestion('geo2d', q);
      }
    });
    await openTopic('geo2d');
    await page.click('#go-practice');
    await page.waitForSelector('.exhausted h3');
    assert.equal(await page.textContent('.exhausted h3'), "You've answered every question here! No more questions");
    assert.match(await page.textContent('.exhausted'), /Try Intermediate/);
    assert.match(await page.textContent('#exhaust-sections'), /Pick another section/);
    await page.click('#exhaust-sections');
    await page.waitForFunction(() => /Hi,|tap a section/.test(document.getElementById('app-content').textContent || ''));
  });

  test('menu: age bands change Math/Geometry/Science section lineups', async () => {
    await start();
    // Age tiles sit above the section menu; default after start() is Young Explorer.
    assert.match(await page.textContent('#band-chooser'), /Choose your adventure|Young Explorer/);
    assert.match(await page.textContent('#app-content'), /Young Explorer|tap a section/i);
    const chooserBox = await page.locator('#band-chooser').boundingBox();
    const navBox = await page.locator('#topic-nav').boundingBox();
    assert.ok(chooserBox && navBox && chooserBox.y < navBox.y, 'age tiles must appear above sections');
    let groups = await page.evaluate(() => [...document.querySelectorAll('#topic-nav .nav-group')].map(g => ({
      title: (g.querySelector('.nav-sum') || g.querySelector('h4')).textContent.trim(),
      topics: [...g.querySelectorAll('button[data-topic]')].map(b => b.dataset.topic)
    })));
    let math = groups.find(g => /Math/.test(g.title));
    let geo = groups.find(g => /Geometry/.test(g.title));
    let science = groups.find(g => /Science/.test(g.title));
    let chemistry = groups.find(g => /Chemistry/.test(g.title));
    assert.deepEqual(math.topics, ['counting', 'compare', 'basicAddition', 'basicSubtraction', 'placeValue', 'wordProblems']);
    assert.deepEqual(geo.topics, ['geo2d', 'perimeter']);
    assert.ok(!science.topics.includes('electricity'));
    assert.ok(chemistry, 'Young Explorer should see Chemistry');
    assert.deepEqual(chemistry.topics, ['mixtures', 'acidsBases']);
    assert.equal(await page.locator('#topic-nav button[data-topic="decimalsPercent"]').count(), 0);
    assert.equal(await page.locator('#topic-nav button[data-topic="atomsMolecules"]').count(), 0);
    await page.locator('#band-chooser').scrollIntoViewIfNeeded();
    await saveShot('menu-math-geometry-phone.png')();

    // Header age badge toggles Young ↔ Big without Settings.
    await page.click('#age-chip');
    await page.waitForFunction(() => document.querySelector('#topic-nav button[data-topic="decimalsPercent"]'));
    assert.match(await page.textContent('#age-chip'), /Big/);
    await page.click('#age-chip');
    await page.waitForFunction(() => document.querySelector('#topic-nav button[data-topic="counting"]'));
    assert.match(await page.textContent('#age-chip'), /Young/);

    // Top adventure tiles switch the section menu.
    await page.click('#band-chooser .band-tile[data-band="older"]');
    await page.waitForFunction(() => document.querySelector('#topic-nav button[data-topic="decimalsPercent"]'));
    assert.equal(await page.getAttribute('#band-chooser .band-tile[data-band="older"]', 'aria-pressed'), 'true');
    groups = await page.evaluate(() => [...document.querySelectorAll('#topic-nav .nav-group')].map(g => ({
      title: (g.querySelector('.nav-sum') || g.querySelector('h4')).textContent.trim(),
      topics: [...g.querySelectorAll('button[data-topic]')].map(b => b.dataset.topic)
    })));
    math = groups.find(g => /Math/.test(g.title));
    geo = groups.find(g => /Geometry/.test(g.title));
    science = groups.find(g => /Science/.test(g.title));
    chemistry = groups.find(g => /Chemistry/.test(g.title));
    assert.ok(math.topics.includes('decimalsPercent') && math.topics.includes('multiplication'));
    assert.equal(math.topics.includes('counting'), false);
    assert.ok(geo.topics.includes('geoAngles') && geo.topics.includes('geo3d'));
    assert.ok(science.topics.includes('electricity'));
    assert.ok(chemistry, 'Big Explorer should see Chemistry');
    assert.deepEqual(chemistry.topics, ['acidsBases', 'atomsMolecules', 'chemicalChanges']);
    assert.equal(await page.locator('#topic-nav button[data-topic="mixtures"]').count(), 0);
    assert.equal(await page.locator('#topic-nav button[data-topic="angles"], #topic-nav button[data-topic="shapes"]').count(), 0);
    await openTopic('perimeter');
    await page.click('#go-practice');
    await page.waitForSelector('.problem-area');
  });

  test('an older save with Angles and Shapes history migrates when the page loads', async () => {
    await start();
    const info = await page.evaluate(() => {
      const h = SMA.sigHash;
      const old = {
        v: 3, playerName: 'Alex', score: 25, best: 25, theme: 'light', soundOn: true,
        progress: { angles: 5, shapes: 2 }, medals: ['angles'],
        difficulty: { angles: 3, geoAngles: 2, shapes: 2 }, diffStreak: { geoAngles: 1 }, diffWrong: {},
        answered: {
          angles: { ids: [], gen: [h('ang|40'), h('ang|165')] },
          shapes: { ids: [], gen: [h('shape|sides|hexagon')] }
        }
      };
      localStorage.setItem(SMA.KEY, JSON.stringify(old));
      return { ang40: h('ga|kind|40'), hex: h('g2|sides|hexagon') };
    });
    await page.reload();
    await page.waitForFunction(() => window.SMA && SMA.state);
    const got = await page.evaluate(() => {
      SMA.state.ageBand = 'older';
      SMA.buildNav();
      return {
        name: SMA.state.playerName,
        score: SMA.state.score,
        level: SMA.getLevel('geoAngles'),
        ang: SMA.state.answered.geoAngles && SMA.state.answered.geoAngles.gen,
        shapes: SMA.state.answered.geo2d && SMA.state.answered.geo2d.gen,
        oldKeys: ['angles', 'shapes'].filter(k => SMA.state.answered[k] || SMA.state.progress[k] || SMA.state.difficulty[k]),
        medals: SMA.state.medals,
        progress: SMA.state.progress,
        buttons: [...document.querySelectorAll('#topic-nav button[data-topic]')].map(b => b.dataset.topic)
      };
    });
    assert.equal(got.name, 'Alex');
    assert.equal(got.score, 25);
    assert.equal(got.level, 3);
    assert.ok(got.ang.includes(info.ang40));
    assert.ok(got.shapes.includes(info.hex));
    assert.deepEqual(got.oldKeys, []);
    assert.deepEqual(got.medals, ['geoAngles']);
    assert.equal(got.progress.geoAngles, 5);
    assert.equal(got.progress.geo2d, 2);
    assert.equal(got.buttons.includes('angles') || got.buttons.includes('shapes'), false);
    assert.ok(got.buttons.includes('geoAngles') && got.buttons.includes('geo2d'));
  });

  test('Smart Mix still serves questions across the topics', async () => {
    await start();
    await page.click('#smart-mix-btn');
    const tags = new Set();
    for (let i = 0; i < 60; i++) {
      await page.waitForSelector('.problem-area .topic-tag');
      tags.add((await page.textContent('.problem-area .topic-tag')).split('·')[1].trim());
      await answerCurrent();
      await page.click('#next-problem');
    }
    const joined = [...tags].join(' | ');
    assert.ok(tags.size >= 8, 'Smart Mix variety: ' + joined);
    const known = await page.evaluate(() => SMA.TOPICS.map(t => t.name));
    [...tags].forEach(t => assert.ok(known.includes(t), 'unknown topic tag ' + t));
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
    assert.match(text, /Version 2\.7\.0/);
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
    await page.waitForSelector('.labs-hub h3');
    assert.match(await page.textContent('.labs-hub h3'), /Science Labs/);
    await page.click('#hub-chain');
    await page.waitForSelector('.lab h3');
    assert.match(await page.textContent('.lab h3'), /Chain Reaction Lab/);
    assert.ok(await page.locator('.lab-card').count() >= 9);
  });

  test('Gyroscope Lab opens, keeps residual near zero, and stops when leaving', async () => {
    await page.click('#lab-btn');
    await page.waitForSelector('#hub-gyro');
    await page.click('#hub-gyro');
    await page.waitForSelector('#gyro-canvas');
    await page.waitForFunction(() => SMA.gyroDebug().running && SMA.gyroDebug().residual < 1e-9);
    await page.click('#gyro-flip');
    await page.waitForFunction(() => SMA.gyroDebug().spinSign === -1 && SMA.gyroDebug().residual < 1e-9);
    await page.click('#gyro-pill-fc');
    assert.equal(await page.evaluate(() => SMA.gyroDebug().showFc), true);
    await page.click('#gyro-start-quiz');
    await page.waitForSelector('#gyro-qnext', { state: 'attached' });
    const nextHidden = await page.evaluate(() => {
      const btn = document.getElementById('gyro-qnext');
      const style = getComputedStyle(btn);
      return { hidden: btn.hidden, display: style.display };
    });
    assert.equal(nextHidden.hidden, true);
    assert.equal(nextHidden.display, 'none');
    await page.evaluate(() => {
      SMA.state.ageBand = 'younger';
      SMA.state.difficulty.gyroscope = 1;
      SMA.showGyroLab();
    });
    await page.waitForSelector('#gyro-canvas');
    assert.equal(await page.evaluate(() => SMA.gyroDebug().eqOpen), false);
    assert.match(await page.textContent('#gyro-eq-toggle'), /peek/);
    await page.click('.gyro-level[data-level="2"]');
    assert.equal(await page.evaluate(() => SMA.gyroDebug().eqOpen), true);
    assert.doesNotMatch(await page.textContent('#gyro-eq-toggle'), /peek/);
    await page.click('.gyro-level[data-level="1"]');
    assert.match(await page.textContent('#gyro-eq-toggle'), /peek/);
    await page.evaluate(() => {
      const sl = document.getElementById('gyro-slider-theta');
      sl.value = '60';
      sl.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.click('#gyro-play');
    await page.click('#gyro-tip');
    await page.waitForFunction(() => SMA.gyroDebug().tipMode && SMA.gyroDebug().omega_s === 0 && SMA.gyroDebug().playing);
    await page.click('#gyro-pill-fc');
    await page.click('#gyro-slow');
    await page.waitForFunction(() => SMA.gyroDebug().thetaDeg > 70, null, { timeout: 4000 });
    const mid = await page.evaluate(() => SMA.gyroDebug());
    assert.equal(Math.round(mid.savedTheta), 60);
    assert.equal(Math.round(mid.sliderTheta), 60);
    await page.click('#gyro-spin-again');
    await page.waitForFunction(() => !SMA.gyroDebug().tipMode && SMA.gyroDebug().omega_s >= 30);
    const restored = await page.evaluate(() => SMA.gyroDebug());
    assert.equal(Math.round(restored.thetaDeg), 60);
    await page.click('#gyro-back');
    await page.waitForSelector('#hub-chain');
    const stopped = await page.evaluate(() => SMA.gyroDebug());
    assert.equal(stopped.running, false);
    assert.equal(stopped.raf, 0);
  });
});
