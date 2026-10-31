/* Screenshot audit: entrance -> helix -> index -> about -> contact, desktop + phone. */
import fs from 'node:fs';

const base = process.argv[2] || 'http://127.0.0.1:8080';
const debug = process.argv[3] || 'http://127.0.0.1:9333';
const wait = ms => new Promise(r => setTimeout(r, ms));
const target = await (await fetch(`${debug}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => socket.addEventListener('open', r));
let id = 0;
const pending = new Map(), errors = [];
socket.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || ''));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => { const cid = ++id; pending.set(cid, { resolve, reject }); socket.send(JSON.stringify({ id: cid, method, params })); });
const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
const out = '.workbuddy/audit';
fs.mkdirSync(out, { recursive: true });
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.data, 'base64')); };

await send('Page.enable'); await send('Runtime.enable');

async function run(label, width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 640 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: width < 901, maxTouchPoints: 1 });
  await send('Page.navigate', { url: base });
  await wait(1500);
  await evaluate('document.fonts.ready');
  await evaluate(`document.documentElement.style.scrollBehavior='auto'`);
  await wait(400);

  const metrics = await evaluate(`(() => {
    const q = s => document.querySelector(s);
    const box = s => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return {top: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width)}; };
    const st = window.CCSGallery && CCSGallery.getScrollTrigger();
    return {
      doc: document.documentElement.scrollHeight, vw: innerWidth, vh: innerHeight,
      entrance: box('#entrance'), hero: box('#hero'), work: box('#work'), about: box('#about'), contact: box('#contact'),
      gallery: st ? {start: Math.round(st.start), end: Math.round(st.end)} : null,
      exhibits: document.querySelectorAll('.exhibit').length,
      cards: document.querySelectorAll('.card').length,
      overflowX: document.documentElement.scrollWidth - innerWidth,
      hasCursor: !!window.CCSCursor, hasFall: !!window.CCSFall,
    };
  })()`);
  console.log(label, JSON.stringify(metrics));

  await shot(`${label}-0-entrance`);
  const st = metrics.gallery;
  const stops = st ? [
    ['1-hero-start', st.start - Math.round(height * 0.3)],
    ['2-helix-1', st.start + (st.end - st.start) * 0.15],
    ['3-helix-2', st.start + (st.end - st.start) * 0.5],
    ['4-helix-3', st.start + (st.end - st.start) * 0.92],
    ['5-after-hero', st.end + height * 0.4],
  ] : [['5-after-hero', metrics.hero.top + metrics.hero.h]];
  for (const [name, y] of stops) {
    await evaluate(`window.scrollTo(0, ${Math.round(y)})`);
    await wait(700);
    await shot(`${label}-${name}`);
  }
  for (const [name, sel] of [['6-work', '#work'], ['7-about', '#about'], ['8-experience', '#experience'], ['9-contact', '#contact']]) {
    await evaluate(`(()=>{const e=document.querySelector('${sel}');window.scrollTo(0, e.getBoundingClientRect().top+scrollY-80)})()`);
    await wait(700);
    await shot(`${label}-${name}`);
  }
  // return to top and verify restoration
  await evaluate(`window.scrollTo(0,0)`); await wait(900);
  const restored = await evaluate(`({y: scrollY, entranceTop: Math.round(document.getElementById('entrance').getBoundingClientRect().top), heroTop: Math.round(document.getElementById('hero').getBoundingClientRect().top)})`);
  console.log(label, 'restored', JSON.stringify(restored));
  await shot(`${label}-a-top-again`);
}

await run('desk', 1440, 900);
await run('phone', 390, 844);

if (errors.length) console.log('CONSOLE ERRORS:\n' + errors.join('\n'));
else console.log('no console errors');
socket.close();
