/* Layout metrics: grid columns, card boxes, type scale, contrast inputs. */
const base = process.argv[2] || 'http://127.0.0.1:8080';
const debug = process.argv[3] || 'http://127.0.0.1:9333';
const wait = ms => new Promise(r => setTimeout(r, ms));
const target = await (await fetch(`${debug}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => socket.addEventListener('open', r));
let id = 0; const pending = new Map();
socket.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } });
const send = (method, params = {}) => new Promise((resolve, reject) => { const cid = ++id; pending.set(cid, { resolve, reject }); socket.send(JSON.stringify({ id: cid, method, params })); });
const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: base });
await wait(2200);
await evaluate('document.fonts.ready');
await evaluate("document.querySelector('[data-filter=all]').click()");
await wait(1200);
const data = await evaluate(`(() => {
  const grid = document.getElementById('workGrid');
  const cards = [...grid.querySelectorAll('.card')].slice(0, 6);
  const box = e => { const r = e.getBoundingClientRect(); return {x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height)}; };
  const styles = getComputedStyle(grid);
  const first = cards[0];
  const media = first.querySelector('.card__media');
  return {
    grid: {...box(grid), cols: styles.columnCount, gap: styles.columnGap},
    cards: cards.map(c => ({title: c.querySelector('.card__title').textContent.slice(0,20), card: box(c), media: box(c.querySelector('.card__media')), img: box(c.querySelector('img,video')), ratio: getComputedStyle(c.querySelector('.card__media')).aspectRatio, fit: getComputedStyle(c.querySelector('img,video')).objectFit})),
    fontSizes: [...new Set([...document.querySelectorAll('h1,h2,h3,h4,p,a,span,button')].map(e => getComputedStyle(e).fontSize))].sort((a,b)=>parseFloat(b)-parseFloat(a)),
    bodyBg: getComputedStyle(document.body).backgroundColor,
    workBg: getComputedStyle(document.getElementById('work')).backgroundColor,
    heroBg: getComputedStyle(document.getElementById('hero')).backgroundColor,
    mutedColor: getComputedStyle(document.querySelector('.hero .hero__identity')).color,
    navH: document.querySelector('.nav').getBoundingClientRect().height,
    footerSize: getComputedStyle(document.querySelector('.footer__name')).fontSize,
  };
})()`);
console.log(JSON.stringify(data, null, 1));
socket.close();
