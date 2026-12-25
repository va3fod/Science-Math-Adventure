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

describe('Science & Math Adventure V2.7.0', { concurrency: 1 }, () => {
  before(async () => {
    browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
    page = await browser.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    await load();
    if (errors.length) throw new Error(errors.join('\n'));
  });
  after(async () => { if (browser) await browser.close(); });

  test('version label is 2.7.0', async () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(html, /<title>Science &amp; Math Adventure! V2\.7\.0/);
    assert.match(html, /V2\.7\.0 · Ages 6–12/);
    assert.doesNotMatch(html, /APP_VERSION = '2\.6\.6'/);
    const version = await page.evaluate(() => SMA.APP_VERSION);
    assert.equal(version, '2.7.0');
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

  test('the merged 2D Shapes topic exhausts and shows the no-more-questions message', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.difficulty.geo2d = 1;
      let n = 0;
      for (let i = 0; i < 3000; i++) {
        const q = SMA.generateUnique('geo2d', SMA.TOPIC_MAP.geo2d.gen);
        if (!q || q.exhausted) break;
        n++;
        SMA.commitQuestion('geo2d', q);
      }
      SMA.showExhausted('geo2d');
      return {
        n,
        title: document.querySelector('.exhausted h3').textContent,
        levels: [...document.querySelectorAll('[data-set-level]')].map(b => b.textContent),
        note: document.querySelector('.exhausted p').textContent
      };
    });
    assert.ok(got.n > 16, 'pool is bigger than the old 16-question Shapes pool: ' + got.n);
    assert.ok(got.n < 3000);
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

  /* ===== V2.5.1: Geometry merge ===== */
  const EXPECTED_MATH = ['counting', 'compare', 'basicAddition', 'basicSubtraction', 'placeValue', 'multiplication', 'division', 'factorsMultiples', 'wordProblems', 'equivalentFractions', 'addFractions', 'decimalsPercent'];
  const EXPECTED_GEOMETRY = ['geo2d', 'geoAngles', 'perimeter', 'triangleArea', 'geoMeasure', 'geo3d'];

  test('menu structure: Math keeps its own topics, Geometry has the moved ones', async () => {
    const got = await page.evaluate(() => ({
      math: SMA.TOPICS.filter(t => t.cat === 'math').map(t => t.id),
      geometry: SMA.TOPICS.filter(t => t.cat === 'geometry').map(t => t.id),
      geometryNames: SMA.TOPICS.filter(t => t.cat === 'geometry').map(t => t.name),
      all: SMA.TOPICS.map(t => t.id),
      cats: SMA.CATS.map(c => c[0])
    }));
    assert.deepEqual(got.math, EXPECTED_MATH);
    assert.deepEqual(got.geometry, EXPECTED_GEOMETRY);
    assert.equal(got.geometryNames.filter(n => /Angles/.test(n)).length, 1);
    assert.equal(got.all.includes('angles'), false);
    assert.equal(got.all.includes('shapes'), false);
    assert.equal(new Set(got.all).size, got.all.length);
    assert.equal(got.cats[0], 'math');
    assert.equal(got.cats[1], 'geometry');
  });

  const COLLECT = (topic, level) => {
    SMA.freshTestState();
    SMA.state.difficulty[topic] = level;
    const rows = [];
    for (let i = 0; i < 3000; i++) {
      const q = SMA.generateUnique(topic, SMA.TOPIC_MAP[topic].gen);
      if (!q || q.exhausted) break;
      rows.push({ sig: q.sig, key: [q.q, String(q.a), q.visual || ''].join('|') });
      SMA.commitQuestion(topic, q);
    }
    return rows;
  };

  test('merged Angles pool contains every old Math angle size and every old Geometry angle question', async () => {
    const res = await page.evaluate(COLLECT_SRC => {
      const collect = eval('(' + COLLECT_SRC + ')');
      const out = {};
      [1, 2, 3].forEach(l => { out[l] = collect('geoAngles', l).map(r => r.sig); });
      return out;
    }, COLLECT.toString());
    const range = (a, b, st) => { const r = []; for (let d = a; d <= b; d += st) r.push(d); return r; };
    const oldMath = { 1: [20, 30, 40, 60, 90, 100, 120, 140, 150, 160], 2: range(10, 170, 10), 3: range(5, 175, 5) };
    const oldGeo = { 1: [30, 45, 60, 90, 120, 135, 150], 2: range(20, 160, 10), 3: range(15, 165, 5) };
    [1, 2, 3].forEach(l => {
      const sigs = new Set(res[l]);
      oldMath[l].forEach(d => assert.ok(sigs.has('ga|kind|' + d), 'math angle ' + d + ' at level ' + l));
      oldGeo[l].forEach(d => assert.ok(sigs.has('ga|kind|' + d), 'geometry angle ' + d + ' at level ' + l));
      assert.equal(sigs.size, res[l].length, 'no repeated signature at level ' + l);
      assert.ok(res[l].some(s => s.startsWith('ga|third|')), 'triangle third-angle questions at level ' + l);
      assert.ok(res[l].some(s => s.startsWith('id:geoang-')), 'fixed Geometry angle questions at level ' + l);
    });
    assert.ok(res[1].includes('ga|right|90'));
    assert.ok(res[1].includes('ga|sum|180'));
  });

  test('merged 2D Shapes pool contains every old Math shape question and the Geometry ones', async () => {
    const res = await page.evaluate(COLLECT_SRC => {
      const collect = eval('(' + COLLECT_SRC + ')');
      const out = {};
      [1, 2, 3].forEach(l => { out[l] = collect('geo2d', l); });
      return out;
    }, COLLECT.toString());
    const oldShapes = [['circle', 0], ['triangle', 3], ['square', 4], ['rectangle', 4], ['pentagon', 5], ['hexagon', 6]];
    [1, 2, 3].forEach(l => {
      const sigs = new Set(res[l].map(r => r.sig));
      oldShapes.forEach(([n, sides]) => {
        assert.ok(sigs.has('g2|name|' + n), 'name ' + n + ' level ' + l);
        if (sides) { assert.ok(sigs.has('g2|sides|' + n), 'sides ' + n + ' level ' + l); assert.ok(sigs.has('g2|corners|' + n), 'corners ' + n + ' level ' + l); }
      });
      assert.ok([...sigs].some(s => s.startsWith('g2|diam|')), 'radius and diameter at level ' + l);
      assert.ok([...sigs].some(s => s.startsWith('id:geo2d-')), 'fixed 2D questions at level ' + l);
      assert.equal(sigs.size, res[l].length, 'no repeated signature');
      const keys = res[l].map(r => r.key);
      assert.equal(new Set(keys).size, keys.length, 'no two identical questions at level ' + l);
    });
  });

  test('moved Perimeter and Triangle Area keep their full pools', async () => {
    const got = await page.evaluate(COLLECT_SRC => {
      const collect = eval('(' + COLLECT_SRC + ')');
      return { per: [1, 2, 3].map(l => collect('perimeter', l).length), tri: [1, 2, 3].map(l => collect('triangleArea', l).length) };
    }, COLLECT.toString());
    // sizes of the 2.5.0 generators: easy 7x6, intermediate 11x9 minus easy block, advanced 19x15 minus intermediate block
    assert.equal(got.per[0], 7 * 6);
    assert.equal(got.per[1], 11 * 9 - 7 * 6);
    assert.equal(got.per[2], 19 * 15 - 11 * 9);
    assert.equal(got.tri[0], 4 * 5);
    assert.equal(got.tri[1], 6 * 9 - 4 * 5);
    assert.equal(got.tri[2], 10 * 14 - 6 * 9);
  });

  const oldState = () => ({
    v: 3, playerName: 'Alex', score: 40, best: 40, theme: 'dark', soundOn: false,
    progress: { angles: 3, shapes: 5, geoAngles: 1, perimeter: 2 },
    medals: ['shapes', 'basicAddition'],
    difficulty: { angles: 2, geoAngles: 3, shapes: 3, geo2d: 2, perimeter: 2 },
    diffStreak: { angles: 1, geoAngles: 2, shapes: 4, geo2d: 1 },
    diffWrong: { angles: 1, shapes: 1, geo2d: 1 },
    cycles: { angles: 2, shapes: 1 },
    answered: {
      angles: { ids: [], gen: ['ang|40', 'ang|90', 'ang|165'].map(x => 'H:' + x) },
      shapes: { ids: [], gen: ['shape|name|pentagon', 'shape|sides|hexagon', 'shape|corners|triangle'].map(x => 'H:' + x) },
      geoAngles: { ids: ['H:id:geoang-001'], gen: ['H:ga|kind|60', 'H:ga|kind|40'] },
      geo2d: { ids: [], gen: ['H:g2|name|pentagon', 'H:g2|diam|3'] },
      perimeter: { ids: [], gen: ['H:per|3|4'] }
    },
    seenLegacy: { angles: ['aaa', 'bbb'], geoAngles: ['bbb', 'ccc'] }
  });
  const hashify = `(o => { const h = x => SMA.sigHash(x.slice(2)); Object.keys(o.answered).forEach(k => { o.answered[k].ids = o.answered[k].ids.map(h); o.answered[k].gen = o.answered[k].gen.map(h); }); return o; })`;

  test('migration merges old Angles and Shapes history into the Geometry topics', async () => {
    const got = await page.evaluate(({ raw, hashSrc }) => {
      const m = SMA.normalizeState(eval(hashSrc)(JSON.parse(raw)));
      const h = SMA.sigHash;
      return {
        keys: Object.keys(m.answered).sort(),
        angGen: m.answered.geoAngles.gen,
        angIds: m.answered.geoAngles.ids,
        shGen: m.answered.geo2d.gen,
        expectAng: ['ga|kind|40', 'ga|kind|60', 'ga|kind|90', 'ga|kind|165'].map(h),
        expectSh: ['g2|name|pentagon', 'g2|sides|hexagon', 'g2|corners|triangle', 'g2|diam|3'].map(h),
        idsExpect: h('id:geoang-001'),
        perGen: m.answered.perimeter.gen,
        perExpect: [h('per|3|4')],
        difficulty: m.difficulty, diffStreak: m.diffStreak, diffWrong: m.diffWrong,
        progress: m.progress, medals: m.medals, cycles: m.cycles, legacy: m.seenLegacy,
        name: m.playerName, score: m.score, theme: m.theme, sound: m.soundOn, v: m.v
      };
    }, { raw: JSON.stringify(oldState()), hashSrc: hashify });
    assert.deepEqual(got.keys, ['geo2d', 'geoAngles', 'perimeter']);
    assert.equal(new Set(got.angGen).size, got.angGen.length);
    got.expectAng.forEach(x => assert.ok(got.angGen.includes(x)));
    assert.equal(got.angGen.length, 4);
    assert.deepEqual(got.angIds, [got.idsExpect]);
    got.expectSh.forEach(x => assert.ok(got.shGen.includes(x)));
    assert.equal(got.shGen.length, 4, 'the old pentagon-name hash and the new one are the same question, so it is stored once');
    assert.deepEqual(got.perGen, got.perExpect);
    // merged level = the higher of the two, and its streak counters come with it
    assert.equal(got.difficulty.geoAngles, 3);
    assert.equal(got.difficulty.geo2d, 3);
    assert.equal(got.difficulty.perimeter, 2);
    assert.equal(got.diffStreak.geoAngles, 2);
    assert.equal(got.diffWrong.geoAngles, undefined);
    assert.equal(got.diffStreak.geo2d, 4);
    assert.equal(got.diffWrong.geo2d, 1);
    ['angles', 'shapes'].forEach(k => {
      assert.equal(k in got.difficulty, false);
      assert.equal(k in got.diffStreak, false);
      assert.equal(k in got.diffWrong, false);
      assert.equal(k in got.progress, false);
      assert.equal(k in got.cycles, false);
      assert.equal(got.medals.includes(k), false);
    });
    assert.equal(got.progress.geoAngles, 3);
    assert.equal(got.progress.geo2d, 5);
    assert.equal(got.progress.perimeter, 2);
    assert.deepEqual(got.medals.sort(), ['basicAddition', 'geo2d']);
    assert.equal(got.cycles.geoAngles, 2);
    assert.deepEqual(got.legacy.geoAngles.sort(), ['aaa', 'bbb', 'ccc']);
    assert.equal(got.name, 'Alex');
    assert.equal(got.score, 40);
    assert.equal(got.theme, 'dark');
    assert.equal(got.sound, false);
    assert.equal(got.v, 5);
  });

  test('migration is idempotent and a lower old level never lowers the merged level', async () => {
    const got = await page.evaluate(({ raw, hashSrc }) => {
      const once = SMA.normalizeState(eval(hashSrc)(JSON.parse(raw)));
      const twice = SMA.normalizeState(JSON.parse(JSON.stringify(once)));
      const low = eval(hashSrc)(JSON.parse(raw));
      low.difficulty = { angles: 1, geoAngles: 2, shapes: 2, geo2d: 1 };
      low.diffStreak = { angles: 2, geoAngles: 1 };
      const m = SMA.normalizeState(low);
      return { same: JSON.stringify(once) === JSON.stringify(twice), lvl: m.difficulty, streak: m.diffStreak };
    }, { raw: JSON.stringify(oldState()), hashSrc: hashify });
    assert.equal(got.same, true);
    assert.equal(got.lvl.geoAngles, 2);
    assert.equal(got.lvl.geo2d, 2);
    assert.equal(got.streak.geoAngles, 1);
  });

  test('an old answered angle or shape question is not asked again after migration', async () => {
    const got = await page.evaluate(({ raw, hashSrc }) => {
      const m = SMA.normalizeState(eval(hashSrc)(JSON.parse(raw)));
      SMA.freshTestState();
      Object.assign(SMA.state, { answered: m.answered, difficulty: { geoAngles: 1, geo2d: 1 } });
      const seen = { ang: [], shapes: [] };
      for (let i = 0; i < 3000; i++) {
        const q = SMA.generateUnique('geoAngles', SMA.TOPIC_MAP.geoAngles.gen);
        if (!q || q.exhausted) break;
        seen.ang.push(q.sig);
        SMA.commitQuestion('geoAngles', q);
      }
      for (let i = 0; i < 3000; i++) {
        const q = SMA.generateUnique('geo2d', SMA.TOPIC_MAP.geo2d.gen);
        if (!q || q.exhausted) break;
        seen.shapes.push(q.sig);
        SMA.commitQuestion('geo2d', q);
      }
      return seen;
    }, { raw: JSON.stringify(oldState()), hashSrc: hashify });
    ['ga|kind|40', 'ga|kind|60', 'ga|kind|90'].forEach(sig => assert.equal(got.ang.includes(sig), false, sig));
    ['g2|name|pentagon', 'g2|sides|hexagon', 'g2|corners|triangle', 'g2|diam|3'].forEach(sig => assert.equal(got.shapes.includes(sig), false, sig));
    assert.equal(got.ang.includes('id:geoang-001'), false);
    assert.ok(got.ang.length > 10 && got.shapes.length > 10);
  });

  test('age bands are 6–12 only with younger/older labels', async () => {
    const got = await page.evaluate(() => ({
      version: SMA.APP_VERSION,
      schema: SMA.SCHEMA_V,
      bands: SMA.AGE_BANDS,
      younger: SMA.normalizeAgeBand('younger'),
      older: SMA.normalizeAgeBand('older'),
      bad: SMA.normalizeAgeBand('teen'),
      title: document.title
    }));
    assert.equal(got.version, '2.7.0');
    assert.equal(got.schema, 5);
    assert.equal(got.bands.younger.ages, '6–8');
    assert.equal(got.bands.older.ages, '9–12');
    assert.equal(got.younger, 'younger');
    assert.equal(got.older, 'older');
    assert.equal(got.bad, 'younger');
    assert.match(got.title, /Ages 6–12/);
    assert.doesNotMatch(got.title, /6–15|10–15|Ages 6–1[456]/);
  });

  test('age bands expose different section lineups for math/science/geometry/chemistry', async () => {
    const got = await page.evaluate(() => {
      const ids = band => SMA.topicsForBand(band).map(t => t.id);
      const y = ids('younger'), o = ids('older');
      const byCat = (list, cat) => SMA.TOPICS.filter(t => list.includes(t.id) && t.cat === cat).map(t => t.id);
      return {
        yMath: byCat(y, 'math'),
        oMath: byCat(o, 'math'),
        ySci: byCat(y, 'science'),
        oSci: byCat(o, 'science'),
        yChem: byCat(y, 'chemistry'),
        oChem: byCat(o, 'chemistry'),
        yGeo: byCat(y, 'geometry'),
        oGeo: byCat(o, 'geometry'),
        cats: SMA.CATS.map(c => c[0]),
        yHasCounting: y.includes('counting'),
        oHasCounting: o.includes('counting'),
        yHasDecimals: y.includes('decimalsPercent'),
        oHasDecimals: o.includes('decimalsPercent'),
        yHasElec: y.includes('electricity'),
        oHasElec: o.includes('electricity'),
        yHasAngles: y.includes('geoAngles'),
        oHasAngles: o.includes('geoAngles'),
        yHasMixtures: y.includes('mixtures'),
        oHasMixtures: o.includes('mixtures'),
        yHasAtoms: y.includes('atomsMolecules'),
        oHasAtoms: o.includes('atomsMolecules'),
        navYoung: (() => { SMA.state.ageBand = 'younger'; SMA.buildNav(); return [...document.querySelectorAll('#topic-nav button[data-topic]')].map(b => b.dataset.topic); })(),
        navOlder: (() => { SMA.state.ageBand = 'older'; SMA.buildNav(); return [...document.querySelectorAll('#topic-nav button[data-topic]')].map(b => b.dataset.topic); })(),
        navCatsYoung: (() => { SMA.state.ageBand = 'younger'; SMA.buildNav(); return [...document.querySelectorAll('#topic-nav details.nav-group')].map(g => g.dataset.cat); })(),
        navCatsOlder: (() => { SMA.state.ageBand = 'older'; SMA.buildNav(); return [...document.querySelectorAll('#topic-nav details.nav-group')].map(g => g.dataset.cat); })()
      };
    });
    assert.equal(got.yHasCounting, true);
    assert.equal(got.oHasCounting, false);
    assert.equal(got.yHasDecimals, false);
    assert.equal(got.oHasDecimals, true);
    assert.equal(got.yHasElec, false);
    assert.equal(got.oHasElec, true);
    assert.equal(got.yHasAngles, false);
    assert.equal(got.oHasAngles, true);
    assert.equal(got.yHasMixtures, true);
    assert.equal(got.oHasMixtures, false);
    assert.equal(got.yHasAtoms, false);
    assert.equal(got.oHasAtoms, true);
    assert.ok(got.cats.includes('chemistry'));
    assert.deepEqual(got.yChem, ['mixtures', 'acidsBases']);
    assert.deepEqual(got.oChem, ['acidsBases', 'atomsMolecules', 'chemicalChanges']);
    assert.ok(got.navCatsYoung.includes('chemistry') && got.navCatsOlder.includes('chemistry'));
    assert.ok(got.yMath.includes('basicAddition') && !got.oMath.includes('basicAddition'));
    assert.ok(got.oMath.includes('multiplication') && !got.yMath.includes('multiplication'));
    assert.deepEqual(got.yGeo, ['geo2d', 'perimeter']);
    assert.ok(got.oGeo.includes('geo3d') && got.oGeo.includes('geoAngles'));
    assert.ok(got.navYoung.includes('counting') && !got.navYoung.includes('decimalsPercent'));
    assert.ok(got.navOlder.includes('decimalsPercent') && !got.navOlder.includes('counting'));
    assert.ok(got.navYoung.includes('mixtures') && !got.navYoung.includes('atomsMolecules'));
    assert.ok(got.navOlder.includes('atomsMolecules') && !got.navOlder.includes('mixtures'));
    assert.notDeepEqual(got.navYoung, got.navOlder);
  });

  test('no sticky bottom bar; accordion nav and header age chip still work on phone', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /id="sticky-age"/);
    assert.doesNotMatch(html, /age-chip-sticky/);
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.onboarded = true;
      SMA.state.ageBand = 'older';
      SMA.setAgeBand('older');
      SMA.showWelcome();
      const sticky = document.getElementById('sticky-age');
      const headerChip = document.getElementById('age-chip');
      const groups = [...document.querySelectorAll('#topic-nav details.nav-group')];
      const openCount = groups.filter(g => g.open).length;
      const labInNav = !!document.querySelector('#topic-nav button[data-lab]');
      const cat = document.getElementById('cat-icon');
      const catZ = cat ? parseInt(getComputedStyle(cat).zIndex, 10) || 0 : 0;
      const bodyPadBottom = getComputedStyle(document.body).paddingBottom;
      headerChip.click();
      return {
        stickyPresent: !!sticky,
        headerChipVisible: headerChip && !headerChip.hidden,
        bandAfter: SMA.state.ageBand,
        openCount,
        groupCount: groups.length,
        labInNav,
        tileDescPx: parseFloat(getComputedStyle(document.querySelector('.band-tile-desc')).fontSize),
        shelfSpacing: getComputedStyle(document.getElementById('badge-shelf')).letterSpacing,
        catBottom: cat ? getComputedStyle(cat).bottom : null,
        catZ,
        bodyPadBottom
      };
    });
    assert.equal(got.stickyPresent, false);
    assert.equal(got.headerChipVisible, true);
    assert.equal(got.bandAfter, 'younger');
    assert.equal(got.labInNav, false);
    assert.ok(got.groupCount >= 4);
    assert.equal(got.openCount, 1);
    assert.ok(got.tileDescPx >= 12, 'tile desc font ' + got.tileDescPx);
    assert.equal(got.shelfSpacing === 'normal' || got.shelfSpacing === '0px', true);
    assert.equal(got.catBottom, '30px');
    assert.ok(got.catZ >= 1000);
    // Base body padding is ~10px; the old sticky dock reserved ~64px — that must stay gone.
    assert.ok(parseFloat(got.bodyPadBottom) <= 16, 'unexpected bottom padding ' + got.bodyPadBottom);
  });

  test('showWelcome scrolls age tiles back into view after onboarding', async () => {
    await page.setViewportSize({ width: 375, height: 667 });
    const got = await page.evaluate(async () => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.ageBand = 'younger';
      SMA.state.onboarded = false;
      SMA.setAgeBand('younger');
      SMA.showOnboarding();
      const btn = document.getElementById('onboard-go');
      btn.scrollIntoView({ block: 'center' });
      const scrolledBefore = (window.scrollY || document.documentElement.scrollTop) > 200;
      btn.click();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const chooser = document.getElementById('band-chooser');
      const top = chooser.getBoundingClientRect().top;
      return {
        scrolledBefore,
        scrollY: Math.round(window.scrollY || document.documentElement.scrollTop),
        chooserTop: Math.round(top),
        tilesInView: top < window.innerHeight && top >= -20,
        welcome: /tap a section above/.test(document.getElementById('app-content').textContent || '')
      };
    });
    assert.equal(got.scrolledBefore, true);
    assert.equal(got.welcome, true);
    assert.equal(got.tilesInView, true);
    assert.ok(got.scrollY < 80, 'expected near top, got scrollY=' + got.scrollY);
  });

  test('header age chip toggles Young ↔ Big and rebuilds the section menu', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.ageBand = 'younger';
      SMA.state.onboarded = true;
      SMA.setAgeBand('younger');
      SMA.showWelcome();
      const before = [...document.querySelectorAll('#topic-nav button[data-topic]')].map(b => b.dataset.topic);
      const chip = document.getElementById('age-chip');
      chip.click();
      const mid = {
        band: SMA.state.ageBand,
        chip: chip.textContent,
        nav: [...document.querySelectorAll('#topic-nav button[data-topic]')].map(b => b.dataset.topic),
        welcomeHasOlder: /Big Explorer/.test(document.getElementById('app-content').textContent),
        tileSelected: document.querySelector('#band-chooser .band-tile[data-band="older"]')?.getAttribute('aria-pressed') === 'true'
      };
      chip.click();
      const after = {
        band: SMA.state.ageBand,
        nav: [...document.querySelectorAll('#topic-nav button[data-topic]')].map(b => b.dataset.topic)
      };
      return { before, mid, after, chipIsButton: chip.tagName === 'BUTTON' };
    });
    assert.equal(got.chipIsButton, true);
    assert.ok(got.before.includes('counting'));
    assert.equal(got.before.includes('decimalsPercent'), false);
    assert.equal(got.mid.band, 'older');
    assert.match(got.mid.chip, /Big/);
    assert.ok(got.mid.nav.includes('decimalsPercent'));
    assert.equal(got.mid.nav.includes('counting'), false);
    assert.equal(got.mid.tileSelected, true);
    assert.equal(got.after.band, 'younger');
    assert.ok(got.after.nav.includes('counting'));
  });

  test('decimals & percent answers match signatures for ages 9–12 content', async () => {
    const problems = await page.evaluate(() => {
      const problems = [];
      const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.001;
      [1, 2, 3].forEach(level => {
        SMA.freshTestState();
        SMA.state.difficulty.decimalsPercent = level;
        const seen = new Set();
        for (let i = 0; i < 8; i++) {
          const q = SMA.generateUnique('decimalsPercent', SMA.genDecimalsPercent);
          if (!q || q.exhausted) break;
          if (seen.has(q.sig)) problems.push('repeat ' + q.sig);
          seen.add(q.sig);
          const p = String(q.sig).split('|');
          if (p[1] === 'tenths' && !near(q.a, +p[2] / 10)) problems.push(q.sig);
          if (p[1] === 'addt' && !near(q.a, (+p[2] + +p[3]) / 10)) problems.push(q.sig);
          if (p[1] === 'p100' && !near(q.a, +p[2])) problems.push(q.sig);
          if (p[1] === 'cents' && !near(q.a, +p[2] / 100)) problems.push(q.sig);
          if (p[1] === 'hundredths' && !near(q.a, +p[2] / 100)) problems.push(q.sig);
          if (p[1] === 'pctof' && !near(q.a, +p[3] * +p[2] / 100)) problems.push(q.sig);
          if (p[1] === 'subh' && !near(q.a, (+p[2] - +p[3]) / 100)) problems.push(q.sig);
          if (q.type === 'mc' && q.options.map(String).indexOf(String(q.a)) < 0) problems.push('opt ' + q.sig);
          if (!q.explain && !q.hints) problems.push('no teach ' + q.sig);
          SMA.commitQuestion('decimalsPercent', q);
        }
      });
      return problems;
    });
    assert.deepEqual(problems, []);
  });

  test('electricity bank has all levels and teachable explainers', async () => {
    const got = await page.evaluate(() => {
      SMA.ensureAllBanks();
      const bank = SMA.TOPIC_BANKS.electricity;
      const levels = { 1: 0, 2: 0, 3: 0 };
      let missing = 0;
      bank.forEach(it => {
        levels[it.level] = (levels[it.level] || 0) + 1;
        const q = SMA.renderFixed(it);
        if (!q.explain) missing++;
        if (q.type === 'mc' && q.options.map(String).indexOf(String(q.a)) < 0) missing += 10;
      });
      return { levels, missing, total: bank.length, topic: !!SMA.TOPIC_MAP.electricity };
    });
    assert.equal(got.topic, true);
    assert.ok(got.levels[1] >= 1 && got.levels[2] >= 1 && got.levels[3] >= 1);
    assert.equal(got.missing, 0);
    assert.ok(got.total >= 12);
  });

  test('acids & bases copy stays kid-safe (no injury or drinking options)', async () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const start = html.indexOf('const ACIDS_BASES_MC');
    const end = html.indexOf('const ATOMS_MOLECULES_MC');
    assert.ok(start > 0 && end > start);
    const block = html.slice(start, end);
    assert.doesNotMatch(block, /Put (it|acids?) in your eye/i);
    assert.doesNotMatch(block, /Drink any bottle|Always drink a big gulp|big gulp/i);
    assert.doesNotMatch(block, /Oven cleaner|Battery fluid|Drain unblocker|battery acid/i);
    assert.doesNotMatch(block, /Mix random garage|under the sink|car battery/i);
    assert.match(block, /Never taste chemicals/i);
    assert.match(block, /protective gear|Adult|adult/i);
    const got = await page.evaluate(() => {
      SMA.ensureAllBanks();
      const bank = SMA.TOPIC_BANKS.acidsBases;
      const blob = bank.map(it => [it.q, it.a, ...(it.wrong || []), it.explain].join(' ')).join('\n');
      return {
        total: bank.length,
        hasEyeInjury: /in your eye|acids in your eyes/i.test(blob),
        hasDrinkOption: /drink a big gulp|Drink any bottle/i.test(blob),
        hasNeverTaste: /never taste chemicals/i.test(blob)
      };
    });
    assert.ok(got.total >= 12);
    assert.equal(got.hasEyeInjury, false);
    assert.equal(got.hasDrinkOption, false);
    assert.equal(got.hasNeverTaste, true);
  });

  test('chemistry banks have levels, explainers, and no states-of-matter topic', async () => {
    const got = await page.evaluate(() => {
      SMA.ensureAllBanks();
      const ids = ['mixtures', 'acidsBases', 'atomsMolecules', 'chemicalChanges'];
      const out = {};
      let missing = 0;
      ids.forEach(id => {
        const bank = SMA.TOPIC_BANKS[id] || [];
        const levels = { 1: 0, 2: 0, 3: 0 };
        bank.forEach(it => {
          levels[it.level] = (levels[it.level] || 0) + 1;
          const q = SMA.renderFixed(it);
          if (!q.explain) missing++;
          if (q.type === 'mc' && q.options.map(String).indexOf(String(q.a)) < 0) missing += 10;
        });
        out[id] = { levels, total: bank.length, topic: !!SMA.TOPIC_MAP[id], cat: SMA.TOPIC_MAP[id] && SMA.TOPIC_MAP[id].cat };
      });
      const chemLearn = ids.map(id => SMA.TOPIC_MAP[id].learn).join(' ');
      return {
        out, missing,
        hasMatterDup: !!SMA.TOPIC_MAP.matter && SMA.TOPIC_MAP.matter.cat === 'science',
        chemMentionsStatesAsOwnTopic: /Solid Liquid Gas|states of matter/i.test(ids.map(id => SMA.TOPIC_MAP[id].name).join(' ')),
        learnPointsToScience: /Solid Liquid Gas/.test(chemLearn),
        demos: {
          mixtures: typeof SMA.TOPIC_MAP.mixtures.demo === 'function',
          atoms: typeof SMA.TOPIC_MAP.atomsMolecules.demo === 'function'
        }
      };
    });
    assert.equal(got.missing, 0);
    assert.equal(got.hasMatterDup, true);
    assert.equal(got.chemMentionsStatesAsOwnTopic, false);
    assert.equal(got.learnPointsToScience, true);
    assert.equal(got.demos.mixtures, true);
    assert.equal(got.demos.atoms, true);
    ['mixtures', 'acidsBases', 'atomsMolecules', 'chemicalChanges'].forEach(id => {
      assert.equal(got.out[id].cat, 'chemistry');
      assert.ok(got.out[id].total >= 12, id + ' total');
      assert.ok(got.out[id].levels[1] >= 1 && got.out[id].levels[2] >= 1 && got.out[id].levels[3] >= 1, id + ' levels');
    });
  });

  test('parent report and daily streak helpers work', async () => {
    const got = await page.evaluate(() => {
      SMA.freshTestState();
      SMA.state.playerName = 'Alex';
      SMA.state.ageBand = 'older';
      SMA.state.progress.basicAddition = 2;
      SMA.state.difficulty.basicAddition = 2;
      SMA.state.lab.gyro = { stars: 2, quiz: true, perfect: false };
      SMA.recordDailyPlay();
      const r = SMA.buildParentReport();
      return {
        band: r.band,
        daily: SMA.state.dailyStreak,
        text: r.text,
        gyroStars: r.gyroStars,
        suggest: r.suggest.length,
        seeded: (() => { SMA.freshTestState(); SMA.state.ageBand = 'older'; SMA.maybeSeedOlderLevel('decimalsPercent'); return SMA.state.difficulty.decimalsPercent; })()
      };
    });
    assert.match(got.band, /9–12/);
    assert.equal(got.daily, 1);
    assert.match(got.text, /Science & Math Adventure/);
    assert.match(got.text, /Gyroscope Lab stars: 2\/3/);
    assert.equal(got.gyroStars, 2);
    assert.ok(got.suggest >= 1);
    assert.equal(got.seeded, 2);
  });

  test('Smart Mix draws from the merged Geometry topics and never from the removed ids', async () => {
    const got = await page.evaluate(() => ({
      ids: SMA.TOPICS.map(t => t.id),
      gens: SMA.TOPICS.every(t => typeof t.gen === 'function')
    }));
    assert.equal(got.gens, true);
    assert.ok(got.ids.includes('geo2d') && got.ids.includes('geoAngles') && got.ids.includes('perimeter') && got.ids.includes('triangleArea'));
    assert.equal(got.ids.includes('shapes') || got.ids.includes('angles'), false);
  });

  test('Gyroscope Lab keeps audited precession physics for CCW and CW spin', async () => {
    const got = await page.evaluate(() => {
      const base = { mass: 0.4, thetaRad: 60 * Math.PI / 180, phi: 0.3, omega_s: 120 };
      const ccw = SMA.computeGyroPhysics({ ...base, spinSign: 1 });
      const cw = SMA.computeGyroPhysics({ ...base, spinSign: -1 });
      const tip = SMA.computeGyroPhysics({ ...base, omega_s: 0, spinSign: 1 });
      const saved = SMA.normalizeState({ lab: { lv: { drop: { stars: 2, quiz: true } }, gyro: { stars: 3, quiz: true, perfect: true } } });
      return {
        ccwErr: ccw.checks.cross_err,
        cwErr: cw.checks.cross_err,
        ccwOp: ccw.Omega_p,
        cwOp: cw.Omega_p,
        fc: ccw.fc_mag,
        fcVec: ccw.f_c_vec,
        fcDot: ccw.f_c_vec.x * ccw.CM.x + ccw.f_c_vec.y * ccw.CM.y,
        tipOp: tip.Omega_p,
        tipLs: tip.L_s_mag,
        chainStars: saved.lab.lv.drop.stars,
        gyroStars: saved.lab.gyro.stars,
        quizCount: SMA.GYRO_QUIZ.length
      };
    });
    assert.ok(got.ccwErr < 1e-12, 'CCW residual ' + got.ccwErr);
    assert.ok(got.cwErr < 1e-12, 'CW residual ' + got.cwErr);
    assert.ok(got.ccwOp > 0);
    assert.ok(got.cwOp < 0);
    assert.ok(Math.abs(got.ccwOp + got.cwOp) < 1e-12);
    assert.ok(got.fc > 0);
    assert.ok(got.fcDot < 0, 'f_c must point inward, toward the axis');
    assert.equal(got.tipOp, 0);
    assert.equal(got.tipLs, 0);
    assert.equal(got.chainStars, 2);
    assert.equal(got.gyroStars, 3);
    assert.ok(got.quizCount >= 3);
  });

  test('Gyroscope arrow lengths stay on canvas and visual spin keeps rising', async () => {
    const got = await page.evaluate(() => {
      const rows = [30, 45, 60, 120, 280].map(omega_s => {
        const phys = SMA.computeGyroPhysics({ mass: 0.4, thetaRad: 60 * Math.PI / 180, phi: 0.2, omega_s, spinSign: 1 });
        return { omega_s, ...SMA.gyroArrowMetrics(phys), vis: SMA.gyroVisualSpinRate(omega_s) };
      });
      const slow = SMA.computeGyroPhysics({ mass: 0.4, thetaRad: 75 * Math.PI / 180, phi: 0, omega_s: 30, spinSign: 1 });
      const light = SMA.computeGyroPhysics({ mass: 0.2, thetaRad: 60 * Math.PI / 180, phi: 0.2, omega_s: 120, spinSign: 1 });
      return { rows, slow: SMA.gyroArrowMetrics(slow), light: SMA.gyroArrowMetrics(light) };
    });
    got.rows.forEach(r => {
      assert.ok(r.fc <= r.w * 0.88 + 1e-9, 'f_c longer than cap at ' + r.omega_s);
      assert.ok(r.ls <= 0.125 + 1e-9, 'L_s too long at ' + r.omega_s);
    });
    assert.ok(got.rows[3].fc + 1e-9 >= 0.035, 'default f_c should stay clearly visible');
    assert.ok(got.light.fc <= got.light.w * 0.88 + 1e-9, 'light-mass f_c stays under the W cap');
    assert.ok(got.rows[0].fc < got.rows[0].w, 'slow-spin f_c should stay shorter than W');
    assert.ok(got.slow.fc <= got.slow.w * 0.88 + 1e-9);
    assert.ok(got.rows[4].lsCapped, 'L_s should cap at 280 rad/s');
    for (let i = 1; i < got.rows.length; i++) assert.ok(got.rows[i].vis > got.rows[i - 1].vis);
  });

  test('a V2.6.6 save loads Chain Reaction stars and starts Gyroscope empty', async () => {
    const got = await page.evaluate(() => {
      const old = {
        v: 5, playerName: 'Alex', score: 18, best: 18, theme: 'dark', soundOn: false, onboarded: true, ageBand: 'older',
        progress: { moonPhases: 3 },
        lab: { v: 1, lv: { drop: { stars: 2, quiz: true, perfect: false, best: 2, plays: 3 } } }
      };
      const m = SMA.normalizeState(old);
      return { name: m.playerName, score: m.score, drop: m.lab.lv.drop.stars, gyro: m.lab.gyro, theme: m.theme, moon: m.progress.moonPhases };
    });
    assert.equal(got.name, 'Alex');
    assert.equal(got.score, 18);
    assert.equal(got.drop, 2);
    assert.equal(got.gyro.stars, 0);
    assert.equal(got.theme, 'dark');
    assert.equal(got.moon, 3);
  });
});
