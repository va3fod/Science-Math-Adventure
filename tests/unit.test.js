import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageUrl = 'file://' + path.join(root, 'index.html');
let browser, page;

async function load() {
  await page.goto(pageUrl);
  await page.waitForFunction(() => window.SMA && SMA.APP_VERSION);
}

describe('Science & Math Adventure V2.5.0', { concurrency: 1 }, () => {
  before(async () => {
    browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
    page = await browser.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    await load();
    if (errors.length) throw new Error(errors.join('\n'));
  });
  after(async () => { if (browser) await browser.close(); });

  test('version label is 2.5.0', async () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(html, /<title>Science &amp; Math Adventure! V2\.5\.0/);
    assert.match(html, /V2\.5\.0 · Ages 6–10/);
    assert.doesNotMatch(html, /APP_VERSION = '2\.4\.0'/);
    const version = await page.evaluate(() => SMA.APP_VERSION);
    assert.equal(version, '2.5.0');
  });

  test('credits and the Interac line stay, with no home address', async () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.equal((html.match(/Made by Val, VA3FOD/g) || []).length >= 1, true);
    assert.match(html, /If you enjoy it, you can send a tip by Interac e-Transfer to aschiuta@gmail.com/);
    assert.doesNotMatch(html, /\b\d{1,5}\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd)\b/);
  });

  test('adaptive thresholds are the documented constants', async () => {
    const rules = await page.evaluate(() => ({
      up: SMA.LEVEL_UP_STREAK,
      down: SMA.LEVEL_DOWN_STREAK,
      names: SMA.LEVEL_NAMES,
      cap: SMA.GENERATOR_SEEN_CAP,
      title: SMA.EXHAUSTED_TITLE
    }));
    assert.deepEqual(rules.up, { 1: 3, 2: 4, 3: 0 });
    assert.deepEqual(rules.down, { 1: 0, 2: 2, 3: 2 });
    assert.deepEqual(rules.names, { 1: 'Easy', 2: 'Intermediate', 3: 'Advanced' });
    assert.equal(rules.cap, 1200);
    assert.equal(rules.title, "You've answered every question here! No more questions");
  });

  test('fixed banks at least double and every level has questions', async () => {
    const report = await page.evaluate(() => {
      SMA.ensureAllBanks();
      const counts = SMA.ORIGINAL_BANK_COUNTS;
      const lens = {
        PLANET_FACTS: SMA.PLANET_FACTS.length,
        SKY_FACTS: SMA.SKY_FACTS.length,
        SKY_MC: SMA.SKY_MC.length,
        LIVING: SMA.LIVING.length,
        MATTER_ITEMS: SMA.MATTER_ITEMS.length,
        MATTER_MC: SMA.MATTER_MC.length,
        MAGNET_MC: SMA.MAGNET_MC.length,
        WATER_MC: SMA.WATER_MC.length,
        GRAVITY_MC: SMA.GRAVITY_MC.length,
        FORCE_ITEMS: SMA.FORCE_ITEMS.length,
        FORCE_MC: SMA.FORCE_MC.length,
        MACHINE_MC: SMA.MACHINE_MC.length,
        GEAR_MC: SMA.GEAR_MC.length,
        PULLEY_MC: SMA.PULLEY_MC.length,
        LEVER_MC: SMA.LEVER_MC.length,
        MOON_MC: SMA.MOON_MC.length,
        dayNight: SMA.dayNightRows().length
      };
      const short = [];
      Object.keys(counts).forEach(k => { if (lens[k] < counts[k] * 2) short.push(k + ' ' + lens[k] + '<' + counts[k] * 2); });
      const stats = SMA.bankStats();
      const gaps = [];
      Object.keys(stats).forEach(id => {
        const s = stats[id];
        if (!s.easy || !s.intermediate || !s.advanced) gaps.push(id);
      });
      return { short, gaps, base: SMA.dayNightRows.base, dayNight: counts.dayNight, lens, stats };
    });
    assert.deepEqual(report.short, []);
    assert.deepEqual(report.gaps, []);
    assert.equal(report.base, report.dayNight);
    console.log('BANK_STATS ' + JSON.stringify(report.stats));
    console.log('BANK_LENS ' + JSON.stringify(report.lens));
  });

  test('fixed questions have stable unique ids and a real answer choice', async () => {
    const problems = await page.evaluate(() => {
      SMA.ensureAllBanks();
      const problems = [];
      Object.keys(SMA.TOPIC_BANKS).forEach(id => {
        const seenId = {};
        const seenQA = {};
        SMA.TOPIC_BANKS[id].forEach(item => {
          if (seenId[item.id]) problems.push('dup id ' + item.id);
          seenId[item.id] = 1;
          const key = String(item.q).trim() + '|' + String(item.a).trim();
          if (seenQA[key]) problems.push('dup qa ' + id);
          seenQA[key] = 1;
          const q = SMA.renderFixed(item);
          if (q.pool !== 'fixed' || q.sig !== 'id:' + item.id) problems.push('sig ' + item.id);
          if (q.type === 'mc') {
            const opts = q.options.map(String);
            if (opts.indexOf(String(q.a)) < 0) problems.push('missing ' + item.id);
            if (new Set(opts).size !== opts.length) problems.push('opts ' + item.id);
          }
        });
      });
      return problems;
    });
    assert.deepEqual(problems, []);
  });

  test('solid faces, edges, and vertices are the standard counts', async () => {
    const table = await page.evaluate(() => SMA.SOLIDS);
    assert.deepEqual([table.cube.faces, table.cube.edges, table.cube.vertices], [6, 12, 8]);
    assert.deepEqual([table.cuboid.faces, table.cuboid.edges, table.cuboid.vertices], [6, 12, 8]);
    assert.deepEqual([table.sphere.faces, table.sphere.edges, table.sphere.vertices], [0, 0, 0]);
    assert.deepEqual([table.cylinder.faces, table.cylinder.edges, table.cylinder.vertices], [3, 2, 0]);
    assert.deepEqual([table.cone.faces, table.cone.edges, table.cone.vertices], [2, 1, 1]);
    assert.deepEqual([table.squarePyramid.faces, table.squarePyramid.edges, table.squarePyramid.vertices], [5, 8, 5]);
    assert.deepEqual([table.triangularPyramid.faces, table.triangularPyramid.edges, table.triangularPyramid.vertices], [4, 6, 4]);
    assert.deepEqual([table.triangularPrism.faces, table.triangularPrism.edges, table.triangularPrism.vertices], [5, 9, 6]);
    assert.equal(table.cube.vertices - table.cube.edges + table.cube.faces, 2);
    assert.equal(table.squarePyramid.vertices - table.squarePyramid.edges + table.squarePyramid.faces, 2);
    assert.equal(table.triangularPyramid.vertices - table.triangularPyramid.edges + table.triangularPyramid.faces, 2);
    assert.equal(table.triangularPrism.vertices - table.triangularPrism.edges + table.triangularPrism.faces, 2);
  });

  test('perimeter, area, and volume formulas match kid arithmetic', async () => {
    const got = await page.evaluate(() => {
      const G = SMA.GEO;
      return {
        rp: G.rectPerimeter(5, 3), ra: G.rectArea(5, 3), sp: G.squarePerimeter(4), sa: G.squareArea(4),
        ta: G.triArea(6, 4), tp: G.triPerimeter(3, 4, 5), c1: G.circCircumference(1), a5: G.circArea(5),
        a10: G.circArea(10), cv: G.cubeVolume(3), bv: G.cuboidVolume(2, 3, 4), yv: G.cylinderVolume(2, 3),
        third: G.triangleThird(60, 60)
      };
    });
    assert.equal(got.rp, 16);
    assert.equal(got.ra, 15);
    assert.equal(got.sp, 16);
    assert.equal(got.sa, 16);
    assert.equal(got.ta, 12);
    assert.equal(got.tp, 12);
    assert.equal(got.c1, 6.28);
    assert.equal(got.a5, 78.5);
    assert.equal(got.a10, 314);
    assert.equal(got.cv, 27);
    assert.equal(got.bv, 24);
    assert.equal(got.yv, 37.68);
    assert.equal(got.third, 60);
  });

  test('triangle side names and a 3-4-5 triangle', async () => {
    const got = await page.evaluate(() => {
      const pts = SMA.triangleFromSides(3, 4, 5);
      const d = (a, b) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
      const sides = [d(0, 2), d(1, 2), d(0, 1)].sort((a, b) => a - b);
      return {
        eq: SMA.sideKind(5, 5, 5),
        iso: SMA.sideKind(5, 5, 8),
        sca: SMA.sideKind(3, 4, 5),
        bad: SMA.sideKind(1, 2, 3),
        acute: SMA.angleKind(40),
        right: SMA.angleKind(90),
        obtuse: SMA.angleKind(120),
        triR: SMA.triangleAngleKind(90, 40),
        triO: SMA.triangleAngleKind(110, 40),
        triA: SMA.triangleAngleKind(50, 60),
        sides
      };
    });
    assert.equal(got.eq, 'Equilateral');
    assert.equal(got.iso, 'Isosceles');
    assert.equal(got.sca, 'Scalene');
    assert.equal(got.bad, null);
    assert.equal(got.acute, 'Acute');
    assert.equal(got.right, 'Right');
    assert.equal(got.obtuse, 'Obtuse');
    assert.equal(got.triR, 'Right');
    assert.equal(got.triO, 'Obtuse');
    assert.equal(got.triA, 'Acute');
    assert.ok(Math.abs(got.sides[0] - 3) < 0.02);
    assert.ok(Math.abs(got.sides[1] - 4) < 0.02);
    assert.ok(Math.abs(got.sides[2] - 5) < 0.02);
  });

  test('generated answers match their signatures', async () => {
    const problems = await page.evaluate(() => {
      const problems = [];
      const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.001;
      function check(q) {
        const p = String(q.sig || '').split('|');
        if (p[0] === 'add' && !near(q.a, +p[1] + +p[2])) problems.push(q.sig);
        if (p[0] === 'sub' && !near(q.a, +p[1] - +p[2])) problems.push(q.sig);
        if ((p[0] === 'mul' || p[0] === 'mulw') && !near(q.a, +p[1] * +p[2])) problems.push(q.sig);
        if ((p[0] === 'div' || p[0] === 'divs') && !near(q.a, +p[1] / +p[2])) problems.push(q.sig);
        if (p[0] === 'per' && !near(q.a, 2 * (+p[1] + +p[2]))) problems.push(q.sig);
        if (p[0] === 'tarea' && !near(q.a, +p[1] * +p[2] / 2)) problems.push(q.sig);
        if (p[0] === 'gm' && p[1] === 'cc' && !near(q.a, SMA.GEO.circCircumference(+p[2]))) problems.push(q.sig);
        if (p[0] === 'gm' && p[1] === 'ca' && !near(q.a, SMA.GEO.circArea(+p[2]))) problems.push(q.sig);
        if (p[0] === 'gm' && p[1] === 'at' && !near(q.a, SMA.GEO.triArea(+p[2], +p[3]))) problems.push(q.sig);
        if (p[0] === 'g3' && p[1] === 'vc' && !near(q.a, SMA.GEO.cubeVolume(+p[2]))) problems.push(q.sig);
        if (p[0] === 'g3' && p[1] === 'vb' && !near(q.a, SMA.GEO.cuboidVolume(+p[2], +p[3], +p[4]))) problems.push(q.sig);
        if (p[0] === 'g3' && p[1] === 'vy' && !near(q.a, SMA.GEO.cylinderVolume(+p[2], +p[3]))) problems.push(q.sig);
        if (p[0] === 'g3' && ['faces', 'edges', 'vertices'].includes(p[1])) {
          const want = SMA.SOLIDS[p[2]][p[1]];
          if (!near(q.a, want)) problems.push(q.sig + '=' + q.a);
        }
        if (p[0] === 'g2' && p[1] === 'sidekind' && q.a !== SMA.sideKind(+p[2], +p[3], +p[4])) problems.push(q.sig);
        if (p[0] === 'ga' && p[1] === 'third' && !near(q.a, 180 - +p[2] - +p[3])) problems.push(q.sig);
        if (p[0] === 'gear' && !near(q.a, +p[3] * (+p[1] / +p[2]))) problems.push(q.sig);
        if (p[0] === 'lev' && !near(q.a, +p[1] * +p[2] / +p[3])) problems.push(q.sig);
        if (q.type === 'mc' && q.options.map(String).indexOf(String(q.a)) < 0) problems.push('opt ' + q.sig);
      }
      ['basicAddition', 'basicSubtraction', 'multiplication', 'division', 'perimeter', 'triangleArea', 'geo2d', 'geoAngles', 'geoMeasure', 'geo3d', 'gears', 'levers'].forEach(topic => {
        [1, 2, 3].forEach(level => {
          SMA.freshTestState();
          SMA.state.difficulty[topic] = level;
          const seen = new Set();
          for (let i = 0; i < 6; i++) {
            const q = SMA.generateUnique(topic, SMA.TOPIC_MAP[topic].gen);
            if (!q || q.exhausted) break;
            if (seen.has(q.sig)) problems.push('repeat ' + q.sig);
            seen.add(q.sig);
            check(q);
            SMA.commitQuestion(topic, q);
          }
        });
      });
      return problems;
    });
    assert.deepEqual(problems, []);
  });

  test('easy addition is 100 questions and then exhausted', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.difficulty.basicAddition = 1;
      const sigs = [];
      let stop = -1;
      for (let i = 0; i < 130; i++) {
        const q = SMA.generateUnique('basicAddition', SMA.genAddition);
        if (!q || q.exhausted) { stop = i; break; }
        sigs.push(q.sig);
        SMA.commitQuestion('basicAddition', q);
      }
      return { n: new Set(sigs).size, stop };
    });
    assert.equal(got.n, 100);
    assert.equal(got.stop, 100);
  });

  test('easy subtraction is 77 questions and then exhausted', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.difficulty.basicSubtraction = 1;
      const sigs = new Set();
      let stop = -1;
      for (let i = 0; i < 100; i++) {
        const q = SMA.generateUnique('basicSubtraction', SMA.genSubtraction);
        if (!q || q.exhausted) { stop = i; break; }
        sigs.add(q.sig);
        SMA.commitQuestion('basicSubtraction', q);
      }
      return { n: sigs.size, stop };
    });
    assert.equal(got.n, 77);
    assert.equal(got.stop, 77);
  });

  test('the shapes topic exhausts and shows the no-more-questions message', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.difficulty.shapes = 1;
      let n = 0;
      for (let i = 0; i < 40; i++) {
        const q = SMA.generateUnique('shapes', SMA.TOPIC_MAP.shapes.gen);
        if (!q || q.exhausted) break;
        n++;
        SMA.commitQuestion('shapes', q);
      }
      SMA.showExhausted('shapes');
      return {
        n,
        title: document.querySelector('.exhausted h3').textContent,
        levels: [...document.querySelectorAll('[data-set-level]')].map(b => b.textContent),
        note: document.querySelector('.exhausted p').textContent
      };
    });
    assert.equal(got.n, 16);
    assert.equal(got.title, "You've answered every question here! No more questions");
    assert.ok(got.levels.some(t => t.includes('Intermediate')));
    assert.ok(got.levels.some(t => t.includes('Advanced')));
    assert.match(got.note, /Reset progress/);
    assert.match(got.note, /another section/);
  });

  test('an answered signature does not return at another level', async () => {
    const hit = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.commitQuestion('basicAddition', { type: 'num', a: 14, q: '10 + 4 = ?', sig: 'add|10|4', pool: 'gen', level: 1 });
      SMA.state.difficulty.basicAddition = 2;
      SMA.setGenContext('basicAddition', 2);
      let again = false;
      for (let i = 0; i < 40; i++) {
        const q = SMA.genAddition();
        if (q && q.sig === 'add|10|4') again = true;
        if (q) SMA.commitQuestion('basicAddition', q);
      }
      return { used: SMA.sigUsed('add|10|4'), again };
    });
    assert.equal(hit.used, true);
    assert.equal(hit.again, false);
  });

  test('answered questions stay gone after a reload', async () => {
    const sig = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.difficulty.basicAddition = 1;
      const q = SMA.genAddition();
      SMA.setGenContext('basicAddition', 1);
      SMA.commitQuestion('basicAddition', q);
      return q.sig;
    });
    await page.reload();
    await page.waitForFunction(() => window.SMA && SMA.APP_VERSION);
    const again = await page.evaluate(saved => {
      SMA.state.difficulty.basicAddition = 1;
      SMA.setGenContext('basicAddition', 1);
      let found = false;
      for (let i = 0; i < 30; i++) {
        const q = SMA.genAddition();
        if (q && q.sig === saved) found = true;
      }
      return { used: SMA.sigUsed(saved), found, name: SMA.state.playerName };
    }, sig);
    assert.equal(again.used, true);
    assert.equal(again.found, false);
    assert.equal(again.name, 'Alex');
  });

  test('a previous session seen-list still blocks that question', async () => {
    const hit = await page.evaluate(() => {
      const q = { lvl: 1, type: 'num', q: '2 + 2 = ?', a: 4 };
      const fp = SMA.fingerprint(q);
      localStorage.setItem(SMA.KEY, JSON.stringify({ seen: { basicAddition: [fp] }, playerName: 'Alex', score: 4, v: 2 }));
      return fp;
    });
    await load();
    const got = await page.evaluate(fp => {
      const q = { type: 'num', q: '2 + 2 = ?', a: 4, sig: 'add|2|2', pool: 'gen', level: 1 };
      return {
        stored: (SMA.state.seenLegacy.basicAddition || []).indexOf(fp) >= 0,
        seen: SMA.questionSeen('basicAddition', q)
      };
    }, hit);
    assert.equal(got.stored, true);
    assert.equal(got.seen, true);
  });

  test('generator history drops the oldest signatures after the cap', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      const hashes = [];
      for (let i = 0; i < SMA.GENERATOR_SEEN_CAP + 5; i++) hashes.push(SMA.sigHash('cap|' + i));
      SMA.state.answered.basicAddition = { ids: [], gen: hashes.slice() };
      SMA.commitQuestion('basicAddition', { type: 'num', a: 1, q: 'x', sig: 'cap|extra', pool: 'gen', level: 1 });
      const gen = SMA.state.answered.basicAddition.gen;
      return { len: gen.length, oldest: gen.indexOf(hashes[0]), kept: gen.indexOf(hashes[6]) >= 0 };
    });
    assert.equal(got.len, 1200);
    assert.equal(got.oldest, -1);
    assert.equal(got.kept, true);
  });

  test('three easy corrects move up, and the fourth intermediate correct moves up', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      const id = 'counting';
      const steps = [];
      for (let i = 0; i < 3; i++) steps.push(SMA.recordDifficulty(id, true).to);
      for (let i = 0; i < 4; i++) steps.push(SMA.recordDifficulty(id, true).to);
      SMA.recordDifficulty(id, true);
      return { steps, final: SMA.getLevel(id) };
    });
    assert.deepEqual(got.steps, [1, 1, 2, 2, 2, 2, 3]);
    assert.equal(got.final, 3);
  });

  test('two wrongs drop advanced to intermediate and intermediate to easy', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      const id = 'magnets';
      SMA.state.difficulty[id] = 3;
      const adv = [SMA.recordDifficulty(id, false).to, SMA.recordDifficulty(id, false).to];
      const mid = [SMA.recordDifficulty(id, false).to, SMA.recordDifficulty(id, false).to];
      const easy = [SMA.recordDifficulty(id, false).to, SMA.recordDifficulty(id, false).to];
      return { adv, mid, easy };
    });
    assert.deepEqual(got.adv, [3, 2]);
    assert.deepEqual(got.mid, [2, 1]);
    assert.deepEqual(got.easy, [1, 1]);
  });

  test('a correct answer clears a wrong streak before it can drop the level', async () => {
    const level = await page.evaluate(() => {
      SMA.freshTestState();
      const id = 'waterCycle';
      SMA.state.difficulty[id] = 3;
      SMA.recordDifficulty(id, false);
      SMA.recordDifficulty(id, true);
      SMA.recordDifficulty(id, false);
      return SMA.getLevel(id);
    });
    assert.equal(level, 3);
  });

  test('the level-up message appears on the third first-try correct', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      const out = [];
      for (let i = 0; i < 3; i++) {
        SMA.debugLoadQuestion('basicAddition', { type: 'num', a: 4, q: '4', sig: 'ui-up-' + i, pool: 'gen', level: 1, hints: [] });
        out.push(SMA.debugSubmit(4));
      }
      return out;
    });
    assert.equal(got[0].level, 1);
    assert.equal(got[1].level, 1);
    assert.equal(got[2].level, 2);
    assert.match(got[2].levelText, /Wonderful! You moved up to Intermediate/);
    assert.match(got[2].badge, /Intermediate/);
  });

  test('two failed questions show the move-down message', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.difficulty.forces = 3;
      let last = null;
      for (let i = 0; i < 2; i++) {
        SMA.debugLoadQuestion('forces', { type: 'mc', a: 'Yes', q: 'q', options: ['Yes', 'No'], sig: 'ui-down-' + i, pool: 'gen', level: 3, hints: [] });
        last = SMA.debugSubmit('No');
      }
      return last;
    });
    assert.equal(got.level, 2);
    assert.match(got.levelText, /That's okay! You moved to Intermediate/);
  });

  test('fixing a missed question does not count toward moving up', async () => {
    const level = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.debugLoadQuestion('division', { type: 'num', a: 5, q: 'q', sig: 'recover', pool: 'gen', level: 1, hints: ['hint'] });
      SMA.debugSubmit(1);
      SMA.debugSubmit(5);
      for (let i = 0; i < 2; i++) {
        SMA.debugLoadQuestion('division', { type: 'num', a: 5, q: 'q', sig: 'recover-' + i, pool: 'gen', level: 1, hints: [] });
        SMA.debugSubmit(5);
      }
      return SMA.getLevel('division');
    });
    assert.equal(level, 1);
  });

  test('decimal circle answers accept 6.28 and reject a wrong tenth', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.debugLoadQuestion('geoMeasure', { type: 'num', a: 6.28, q: 'c', sig: 'gm|cc|1', pool: 'gen', level: 3, hints: ['hint'] });
      const ok = SMA.debugSubmit('6.28');
      SMA.debugLoadQuestion('geoMeasure', { type: 'num', a: 6.28, q: 'c', sig: 'gm|cc|1b', pool: 'gen', level: 3, hints: ['hint'] });
      const bad = SMA.debugSubmit('6.20');
      SMA.debugLoadQuestion('basicAddition', { type: 'num', a: 4, q: '4', sig: 'int', pool: 'gen', level: 1, hints: [] });
      const words = SMA.debugSubmit('3.14');
      return { ok: ok.feedback, bad: bad.feedback, words: words.feedback };
    });
    assert.match(got.ok, /Awesome|Great|got it|Super|Woohoo|Brilliant/);
    assert.match(got.bad, /Not quite|Good try/);
    assert.match(got.words, /Numbers only/);
  });

  test('reset progress clears questions and levels and keeps the player', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.score = 12;
      SMA.state.best = 20;
      SMA.state.badges = ['first'];
      SMA.state.soundOn = false;
      SMA.state.theme = 'dark';
      SMA.state.difficulty.geo3d = 3;
      SMA.state.progress.geo3d = 4;
      SMA.state.medals = ['geo3d'];
      SMA.commitQuestion('geo3d', { type: 'num', a: 1, q: 'q', sig: 'id:geo3d-001', pool: 'fixed', level: 1, id: 'geo3d-001' });
      SMA.resetProgress();
      return {
        name: SMA.state.playerName,
        score: SMA.state.score,
        best: SMA.state.best,
        badge: SMA.state.badges.indexOf('first') >= 0,
        sound: SMA.state.soundOn,
        theme: SMA.state.theme,
        level: SMA.getLevel('geo3d'),
        progress: SMA.state.progress.geo3d || 0,
        medals: SMA.state.medals.length,
        answered: SMA.state.answered.geo3d ? 1 : 0
      };
    });
    assert.equal(got.name, 'Alex');
    assert.equal(got.score, 12);
    assert.equal(got.best, 20);
    assert.equal(got.badge, true);
    assert.equal(got.sound, false);
    assert.equal(got.theme, 'dark');
    assert.equal(got.level, 1);
    assert.equal(got.progress, 0);
    assert.equal(got.medals, 0);
    assert.equal(got.answered, 0);
  });
});
