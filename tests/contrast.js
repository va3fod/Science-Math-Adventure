import { chromium } from 'playwright-core';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageUrl = 'file://' + path.join(root, 'index.html');

const auditFn = () => {
  function parseColor(s) {
    if (!s || s === 'transparent' || s === 'none') return null;
    const m = String(s).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map(x => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function composite(fg, bg) {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a
    };
  }
  function rel(c) {
    const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function ratio(a, b) {
    const L1 = rel(a), L2 = rel(b);
    const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
    return (hi + 0.05) / (lo + 0.05);
  }
  function visible(el) {
    if (!(el instanceof Element)) return false;
    let e = el;
    while (e) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      e = e.parentElement;
    }
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1;
  }
  function layerOf(el) {
    const cs = getComputedStyle(el);
    const bg = parseColor(cs.backgroundColor);
    const stops = [];
    const img = cs.backgroundImage || '';
    if (img && img !== 'none') {
      for (const m of img.matchAll(/rgba?\([^)]+\)/g)) {
        const c = parseColor(m[0]);
        if (c && c.a > 0.05) stops.push(c);
      }
    }
    return { bg, stops };
  }
  function covers(layer) {
    if (layer.bg && layer.bg.a >= 0.98) return true;
    return layer.stops.length > 0 && layer.stops.every(c => c.a >= 0.98);
  }
  function backdrops(el) {
    const layers = [];
    let e = el;
    while (e && e.nodeType === 1) {
      const layer = layerOf(e);
      layers.push(layer);
      if (covers(layer)) break;
      e = e.parentElement;
    }
    let bases = [{ r: 255, g: 255, b: 255, a: 1 }];
    for (let i = layers.length - 1; i >= 0; i--) {
      const { bg, stops } = layers[i];
      let next = bases.map(b => (bg && bg.a > 0) ? composite(bg, b) : b);
      if (stops.length) {
        const painted = [];
        stops.forEach(s => next.forEach(b => painted.push(composite(s, b))));
        next = painted;
      }
      bases = next;
    }
    return bases;
  }
  function worst(fg, bgs) {
    let low = 21;
    bgs.forEach(bg => { low = Math.min(low, ratio(fg, bg)); });
    return low;
  }
  const violations = [];
  function note(kind, el, value, need, sample) {
    if (value + 0.02 < need) {
      const label = (el.innerText || el.textContent || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 70);
      violations.push({ kind, value: Math.round(value * 100) / 100, need, label, sample });
    }
  }
  document.querySelectorAll('body *').forEach(el => {
    if (!visible(el) || el.closest('#browser-tip')) return;
    if (el.matches(':disabled')) return;
    if (el.closest('svg')) return;
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
    if (!own || !/[A-Za-z0-9]/.test(own)) return;
    const cs = getComputedStyle(el);
    const fg = parseColor(cs.color);
    if (!fg || fg.a < 0.4) return;
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    note('text', el, worst(fg, backdrops(el)), large ? 3 : 4.5, cs.color + ' on ' + cs.backgroundColor);
  });
  document.querySelectorAll('input[placeholder]').forEach(el => {
    if (!visible(el) || el.closest('#browser-tip')) return;
    const cs = getComputedStyle(el, '::placeholder');
    const fg = parseColor(cs.color);
    if (!fg || fg.a < 0.4) return;
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    note('placeholder', el, worst(fg, backdrops(el)), large ? 3 : 4.5, cs.color + ' ' + (el.getAttribute('placeholder') || ''));
  });
  document.querySelectorAll('svg text, svg .gi').forEach(el => {
    if (!visible(el)) return;
    const cs = getComputedStyle(el);
    const fg = parseColor(cs.fill) || parseColor(cs.color);
    if (!fg) return;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
    const x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2));
    const y = Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2));
    const prev = el.style.visibility;
    el.style.visibility = 'hidden';
    const under = document.elementFromPoint(x, y);
    el.style.visibility = prev;
    let bg = null;
    let e = under;
    while (e && e.namespaceURI === 'http://www.w3.org/2000/svg') {
      const tag = (e.tagName || '').toLowerCase();
      if (['polygon', 'rect', 'circle', 'ellipse', 'path'].includes(tag)) {
        const fill = parseColor(getComputedStyle(e).fill);
        if (fill && fill.a > 0.5) { bg = fill; break; }
      }
      e = e.parentElement;
    }
    if (!bg) {
      const host = (under && under.closest && under.closest('svg')) || el.closest('svg');
      bg = backdrops(host && host.parentElement ? host.parentElement : el)[0];
    }
    note('svg-text', el, ratio(fg, bg), 4.5, cs.fill);
  });
  document.querySelectorAll('.geo-svg .gf, .geo-svg .gf2, .geo-svg .gf3').forEach(el => {
    if (!visible(el)) return;
    const cs = getComputedStyle(el);
    const fill = parseColor(cs.fill);
    const stroke = parseColor(cs.stroke);
    if (!fill || !stroke) return;
    note('svg-stroke', el, ratio(stroke, fill), 3, cs.stroke + ' / ' + cs.fill);
  });
  return violations;
};

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const failures = [];
async function scene(name, theme) {
  if (theme) {
    await page.evaluate(mode => {
      document.documentElement.setAttribute('data-theme', mode);
      if (window.SMA) SMA.state.theme = mode;
    }, theme);
  }
  await page.waitForTimeout(40);
  const found = await page.evaluate(auditFn);
  found.forEach(v => failures.push(name + ' ' + v.kind + ' ' + v.value + '<' + v.need + ' "' + v.label + '" ' + v.sample));
}

await page.goto(pageUrl);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.SMA);
await page.fill('#name-input', 'Alex');
await page.click('#name-start');
await page.waitForFunction(() => document.getElementById('name-modal').style.display !== 'block');
const onboard = page.locator('#onboard-go');
if (await onboard.count()) await onboard.click();

async function openTopic(id) {
  await page.evaluate(tid => {
    const btn = document.querySelector(`#topic-nav button[data-topic="${tid}"]`);
    if (!btn) throw new Error('missing topic ' + tid);
    const details = btn.closest('details');
    if (details) details.open = true;
  }, id);
  await page.locator(`#topic-nav button[data-topic="${id}"]`).click();
}

for (const theme of ['light', 'dark']) {
  await scene('welcome-' + theme, theme);
  await openTopic('geo2d');
  await page.waitForSelector('#lvl-badge');
  await scene('learn-' + theme, theme);
  const diagrams = page.locator('.learn-section .geo-svg');
  const diagramCount = await diagrams.count();
  for (let i = 0; i < diagramCount; i++) {
    await diagrams.nth(i).scrollIntoViewIfNeeded();
    await scene('learn-diagram-' + i + '-' + theme, theme);
  }
  await page.click('#go-practice');
  for (let i = 0; i < 20; i++) {
    if (await page.locator('.problem-area .geo-svg').count()) break;
    await page.evaluate(() => {
      const q = SMA.currentQuestion();
      if (q.type === 'num') {
        document.getElementById('answer-input').value = String(q.a);
        document.getElementById('check-btn').click();
      } else {
        [...document.querySelectorAll('.choices button')].find(b => String(q.options[+b.dataset.i]) === String(q.a)).click();
      }
      SMA.cancelAutoNext();
    });
    await page.click('#next-problem');
    await page.waitForSelector('.problem-area');
  }
  await page.locator('.geo-svg').scrollIntoViewIfNeeded();
  await scene('geometry-' + theme, theme);
  await page.evaluate(() => {
    SMA.freshTestState();
    SMA.state.playerName = 'Alex';
    SMA.showExhausted('geo2d');
  });
  await scene('exhausted-' + theme, theme);
  await page.evaluate(() => {
    const host = document.getElementById('app-content');
    host.insertAdjacentHTML('afterbegin', '<div id="level-change" class="level-change up" role="status">Wonderful! You moved up to Intermediate. These questions will be a little more challenging.</div>');
    host.insertAdjacentHTML('afterbegin', '<div id="level-change-down" class="level-change down" role="status">That\'s okay! You moved to Easy. Extra practice will make you strong.</div>');
  });
  await scene('level-banner-' + theme, theme);
  await page.click('#settings-btn');
  await page.waitForFunction(() => document.getElementById('settings-modal').style.display === 'block');
  await scene('settings-' + theme, theme);
  await page.click('#settings-close');
  await page.click('#lab-btn');
  await page.waitForSelector('#hub-gyro');
  await scene('labs-hub-' + theme, theme);
  await page.click('#hub-gyro');
  await page.waitForSelector('#gyro-canvas');
  await page.locator('#gyro-lab').scrollIntoViewIfNeeded();
  await scene('gyro-lab-' + theme, theme);
  await page.evaluate(() => SMA.showWelcome());
}

await browser.close();
if (failures.length) {
  console.log('CONTRAST VIOLATIONS ' + failures.length);
  failures.slice(0, 40).forEach(line => console.log(line));
  process.exit(1);
}
console.log('CONTRAST VIOLATIONS 0');
