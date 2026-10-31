/* Browser regression check. Start a static server on :8080 and Chrome with
   --remote-debugging-port=9333, then run node tools/check_portfolio.mjs.
   Uses Chrome's real layout engine and native dialog behavior; no packages. */
import fs from 'node:fs';

const base = process.argv[2] || 'http://127.0.0.1:8080';
const debug = process.argv[3] || 'http://127.0.0.1:9333';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const target = await (await fetch(`${debug}/json/new?about:blank`, {method: 'PUT'})).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve));
let id = 0, failures = 0, checks = 0;
const pending = new Map(), exceptions = [];
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
  if (message.id && pending.has(message.id)) {
    const {resolve, reject} = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const callId = ++id;
  pending.set(callId, {resolve, reject});
  socket.send(JSON.stringify({id: callId, method, params}));
});
const evaluate = async expression => {
  const result = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
};
const check = (label, okay, detail) => {
  checks++;
  if (!okay) failures++;
  console.log(`${okay ? 'PASS' : 'FAIL'} ${label}${!okay && detail ? ': ' + JSON.stringify(detail) : ''}`);
};
const shot = async name => {
  const result = await send('Page.captureScreenshot', {format: 'png'});
  fs.mkdirSync('.workbuddy', {recursive: true});
  fs.writeFileSync(`.workbuddy/verified-${name}.png`, Buffer.from(result.data, 'base64'));
};
await send('Page.enable');
await send('Runtime.enable');
await send('Page.bringToFront');
await send('Page.addScriptToEvaluateOnNewDocument', {source: `localStorage.setItem('ccs-lang', 'en');`});

async function viewport(width, height = 900, lang = 'en', reduced = false) {
  await send('Page.bringToFront');
  await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: width < 640});
  await send('Emulation.setTouchEmulationEnabled', {enabled: width < 901, maxTouchPoints: 1});
  await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference'}]});
  await send('Page.navigate', {url: base});
  await wait(900);
  await evaluate('document.fonts.ready');
  await evaluate(`document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('[data-lang="${lang}"]').click();`);
  await wait(200);
}

async function scrollGallery(fraction) {
  await evaluate(`(() => { const t = CCSGallery.getScrollTrigger(); window.scrollTo({top:t.start + (t.end - t.start) * ${fraction},behavior:'instant'}); })()`);
  await wait(900);
}

const galleryState = () => evaluate(`(() => {
  const t = CCSGallery.getScrollTrigger(), hero = document.getElementById('hero').getBoundingClientRect();
  return {id:document.getElementById('galleryViewport').dataset.activeWork, position:CCSGallery.getPosition(), y:scrollY,
    title:document.getElementById('galleryTitle').textContent, count:document.getElementById('galleryPosition').textContent,
    top:hero.top,bottom:hero.bottom,navBottom:document.querySelector('.nav').getBoundingClientRect().bottom,
    transform:document.querySelector('.exhibit').style.transform, pin:!!t, start:t?.start, end:t?.end,
    total:document.querySelectorAll('.exhibit').length, spacers:document.querySelectorAll('.exhibition-scroll-shell').length};
})()`);

async function checkMotionRoundTrips() {
  const capture=`['.entrance__sculpture','.entrance__identity','.entrance__planes','.entrance__foot'].map(s=>{const c=getComputedStyle(document.querySelector(s));return {opacity:+c.opacity,matrix:Array.from(new DOMMatrixReadOnly(c.transform).toFloat64Array())}})`;
  for(const width of [1440,390]) {
    await viewport(width,width===390?844:900);
    const initial=await evaluate(capture);
    for(let pass=0;pass<2;pass++) {
      await evaluate(`window.scrollTo({top:CCSGallery.getScrollTrigger().end+100,behavior:'instant'})`);await wait(700);
      await evaluate(`ScrollTrigger.refresh();document.querySelector('[data-lang="${pass?'en':'zh'}"]').click()`);
      await evaluate(`window.scrollTo({top:0,behavior:'instant'})`);await wait(1100);
      const restored=await evaluate(capture);
      check(`${width}: entrance restores after exit, refresh and return (${pass+1})`,restored.every((state,i)=>Math.abs(state.opacity-initial[i].opacity)<.002 && state.matrix.every((n,j)=>Math.abs(n-initial[i].matrix[j])<.02)),{initial,restored});
      check(`${width}: restored entrance stays inside viewport (${pass+1})`,await evaluate(`Math.abs(entrance.getBoundingClientRect().top-document.querySelector('.nav').offsetHeight)<2`));
    }
    await send('Input.synthesizeScrollGesture',{x:width*.7,y:400,yDistance:-3000,speed:2200,gestureSourceType:'mouse',preventFling:true});
    await evaluate(`ScrollTrigger.refresh()`);
    await send('Input.synthesizeScrollGesture',{x:width*.7,y:400,yDistance:600,speed:1200,gestureSourceType:'mouse',preventFling:true});
    await send('Input.synthesizeScrollGesture',{x:width*.7,y:400,yDistance:-800,speed:1600,gestureSourceType:'mouse',preventFling:true});
    await send('Input.synthesizeScrollGesture',{x:width*.7,y:400,yDistance:6500,speed:3000,gestureSourceType:'mouse',preventFling:true});await wait(1100);
    check(`${width}: continuous native scroll returns to a visible homepage`,await evaluate(`scrollY<1 && Math.abs(entrance.getBoundingClientRect().top-document.querySelector('.nav').offsetHeight)<2 && +getComputedStyle(document.querySelector('.entrance__identity')).opacity>.99`));
    await evaluate(`CCSGallery.goTo(3)`);await wait(1000);
    const centers=await evaluate(`[2,3,4,5].map(i=>{const el=document.querySelectorAll('.exhibit')[i],r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,projectedScale:r.width/el.offsetWidth}})`);
    check(`${width}: artwork follows a vertical helix with depth`,centers[0].y<centers[1].y-40 && centers[2].y>centers[1].y+40 && centers[0].x<centers[1].x-30 && centers[2].x>centers[1].x+30 && centers[3].projectedScale<centers[1].projectedScale*.85,centers);
  }
}

try {
  await checkMotionRoundTrips();
  for (const [width, height, lang] of [[1440,900,'en'], [1280,800,'en'], [1024,768,'en'], [900,900,'en'], [768,1024,'en'], [390,844,'en'], [360,800,'en'], [320,740,'en'], [844,390,'en'], [390,844,'zh'], [1280,800,'zh']]) {
    await viewport(width, height, lang);
    const metrics = await evaluate(`(() => {
      const rect = s => document.querySelector(s).getBoundingClientRect();
      const x = rect('#workGrid').x;
      const heads = [...document.querySelectorAll('.section__head')].map(el => el.getBoundingClientRect().x);
      const brand = rect('.nav__brand'), language = rect('.lang-switch'), toggle = rect('.nav__toggle'), links = rect('.nav__links');
      const navFits = width => width <= 600 ? brand.right <= language.left + 1 && language.right <= toggle.left + 1 : brand.right <= links.left + 1 && links.right <= language.left + 1;
      return {overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        aligned: heads.every(left => Math.abs(left - x) < 1) && Math.abs(brand.x - x) < 1,
        navFits: navFits(innerWidth), pinned: document.documentElement.classList.contains('pin-ready'),
        titleFits: rect('#heroTitle').width <= innerWidth,
        gridColumns: getComputedStyle(document.querySelector('#workGrid')).gridTemplateColumns,
        headers: heads, x};
    })()`);
    check(`${width}×${height} ${lang}: no horizontal overflow`, !metrics.overflow, metrics);
    check(`${width}×${height} ${lang}: shared content and navigation edges`, metrics.aligned, metrics);
    check(`${width}×${height} ${lang}: navigation controls fit`, metrics.navFits, metrics);
    check(`${width}×${height} ${lang}: title fits`, metrics.titleFits, metrics);
  }

  await viewport(1440);
  check('opening scene has an original sculpture and real artwork',await evaluate(`document.querySelectorAll('#wireSculpture path').length>30 && document.querySelectorAll('.scene-plane img').length===4 && !!ScrollTrigger.getById('entrance-scroll')`));
  const introBefore=await evaluate(`getComputedStyle(document.querySelector('.entrance__sculpture')).transform`);
  await evaluate(`window.scrollTo({top:300,behavior:'instant'})`);await wait(900);
  check('opening sculpture responds to native page scrolling',introBefore!==await evaluate(`getComputedStyle(document.querySelector('.entrance__sculpture')).transform`));
  await scrollGallery(0);
  // Scroll position is the single source of truth, including controls and gestures.
  const start = await galleryState();
  check('gallery creates one pin and begins with the first work',start.pin && start.spacers===1 && start.position<.02,start);
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:700,y:450,deltaX:0,deltaY:240});
  await wait(900);
  const wheel = await galleryState();
  check('native wheel visibly advances the spatial exhibition',wheel.y>start.y && wheel.position>start.position+.05 && wheel.transform!==start.transform,wheel);
  await scrollGallery(.025);
  const fractional1=await galleryState();
  await scrollGallery(.055);
  const fractional2=await galleryState();
  check('artwork moves continuously even before the active index changes',fractional1.id===fractional2.id && fractional1.transform!==fractional2.transform && fractional2.position>fractional1.position+.1,{fractional1,fractional2});
  const samples=[];
  for(const progress of [.25,.5,.75]) { await scrollGallery(progress); samples.push(await galleryState()); }
  check('stage remains pinned below navigation throughout the sequence',samples.every(s=>Math.abs(s.top-s.navBottom)<3 && s.bottom<=903),samples);
  check('project titles and sequence numbers follow scroll progress',new Set(samples.map(s=>s.id)).size===3 && new Set(samples.map(s=>s.title)).size===3 && samples.every(s=>parseInt(s.count,10)===Math.round(s.position)+1),samples);
  await shot('scroll-midpoint');
  await scrollGallery(.25);
  const reversed=await galleryState();
  check('reverse scrolling restores the earlier work and composition',reversed.id===samples[0].id && Math.abs(reversed.position-samples[0].position)<.02,reversed);
  await evaluate(`window.scrollTo({top:CCSGallery.getScrollTrigger().end+250,behavior:'instant'})`); await wait(900);
  const exited=await galleryState();
  check('scrolling past the final work releases the stage into the index',exited.top<exited.navBottom-100 && exited.position>exited.total-1.03,exited);
  await scrollGallery(.25);
  await evaluate(`document.querySelector('.exhibition__index').click()`); await wait(1000);
  check('All works skips the pinned sequence',await evaluate(`document.getElementById('work').getBoundingClientRect().top<innerHeight/2 && scrollY>CCSGallery.getScrollTrigger().end`));
  await scrollGallery(0);
  const stopped = await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`);
  await evaluate(`document.getElementById('galleryNext').click()`);
  await wait(1000);
  check('next control moves through the gallery',stopped !== await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`));
  const manual=await galleryState();
  check('manual navigation seeks the matching native scroll position',Math.abs((manual.y-manual.start)/(manual.end-manual.start)*(manual.total-1)-manual.position)<.03,manual);
  await evaluate(`document.getElementById('galleryViewport').focus()`);
  const beforeKey = await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight'});
  await wait(1000);
  check('arrow keys navigate the gallery',beforeKey !== await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`));
  const dragY = await evaluate(`document.getElementById('galleryViewport').getBoundingClientRect().top + 100`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:700,y:dragY,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:450,y:dragY,buttons:1,button:'left'});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:450,y:dragY,button:'left',clickCount:1});
  await wait(1000);
  check('drag does not accidentally open a project',await evaluate(`!document.getElementById('workViewer').open`));
  const dragged=await galleryState();
  check('horizontal dragging updates the shared scroll position',dragged.position>manual.position+1 && Math.abs((dragged.y-dragged.start)/(dragged.end-dragged.start)*(dragged.total-1)-dragged.position)<.03,dragged);
  await scrollGallery(0);
  await evaluate(`document.querySelector('#galleryTrack .is-current').click()`);
  check('gallery opens the selected work and its introduction',await evaluate(`document.getElementById('workViewer').open && location.hash==='#project=w-10' && document.getElementById('viewerDescription').textContent.length>30`));
  await evaluate(`document.getElementById('workViewer').close()`); await wait(100);
  check('closing gallery project restores gallery focus',await evaluate(`document.activeElement.closest('#galleryTrack') !== null`));
  await scrollGallery(.5);
  const beforeDetail=await galleryState();
  await evaluate(`document.getElementById('galleryOpen').click()`); await wait(250);
  await evaluate(`document.getElementById('workViewer').close()`); await wait(700);
  const afterDetail=await galleryState();
  check('opening and closing details preserves midway scroll and project',Math.abs(beforeDetail.y-afterDetail.y)<2 && beforeDetail.id===afterDetail.id,{beforeDetail,afterDetail});
  for(const lang of ['zh','en','zh','en']) { await evaluate(`document.querySelector('[data-lang="${lang}"]').click()`); await wait(250); }
  const afterLanguages=await galleryState();
  check('language changes preserve progress and do not duplicate pins',afterLanguages.spacers===1 && beforeDetail.id===afterLanguages.id && Math.abs(beforeDetail.position-afterLanguages.position)<.03,afterLanguages);
  await evaluate(`document.querySelector('[data-filter="all"]').click();document.getElementById('work').scrollIntoView();`);await wait(300);
  const ratios = await evaluate(`Array.from(document.querySelectorAll('#workGrid .card')).map(c=>{const w=CCSWorks.state.data.works[+c.dataset.workIndex],r=c.querySelector('.card__media').getBoundingClientRect();return {id:w.id,error:Math.abs(r.width/r.height - w.width/w.height)}})`);
  check('every artwork frame follows its intrinsic ratio',ratios.every(r=>r.error<.015),ratios.filter(r=>r.error>=.015));
  await viewport(1440);
  await evaluate(`document.querySelector('[data-filter="photography"]').click(); document.querySelector('#work').scrollIntoView();`);
  await wait(1000);
  check('filter shows six photographs and updates count', await evaluate(`document.querySelectorAll('#workGrid .card:not(.is-hidden)').length === 6 && document.getElementById('workCount').textContent === '6 of 23 works'`));
  await evaluate(`document.querySelector('#workGrid .card:not(.is-hidden)').click()`);
  await wait(250);
  check('image opens in native modal with uncropped artwork', await evaluate(`document.getElementById('workViewer').open && !!document.querySelector('#viewerMedia img') && getComputedStyle(document.querySelector('#viewerMedia img')).objectFit === 'contain'`));
  check('viewer traps focus inside dialog', await evaluate(`document.getElementById('workViewer').contains(document.activeElement)`));
  await shot('desktop-viewer');
  await send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight'});
  check('arrow key advances within filtered works', await evaluate(`document.getElementById('viewerPosition').textContent === '2 / 6'`));
  await send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape'});
  await wait(100);
  const afterEscape = await evaluate(`({open: document.getElementById('workViewer').open, focus: document.activeElement.className, locked: document.documentElement.classList.contains('viewer-open')})`);
  check('Escape closes viewer and restores card focus', !afterEscape.open && afterEscape.focus.includes('card') && !afterEscape.locked, afterEscape);

  await evaluate(`document.querySelector('[data-lang="zh"]').click()`);
  await wait(100);
  check('language change preserves category and translates count', await evaluate(`document.querySelector('[data-filter="photography"]').getAttribute('aria-pressed') === 'true' && document.getElementById('workCount').textContent === '6 / 23 件作品'`));
  await evaluate(`document.querySelector('#workGrid .card:not(.is-hidden)').click()`);
  check('viewer title and introduction follow translated project', await evaluate(`(() => { const card = document.querySelector('#workGrid .card:not(.is-hidden)'); const work = CCSWorks.state.data.works[+card.dataset.workIndex]; return document.getElementById('viewerTitle').textContent === card.querySelector('.card__title').textContent && document.getElementById('viewerDescription').textContent === work.descriptionZh; })()`));
  await evaluate(`document.getElementById('workViewer').close(); document.querySelector('[data-lang="en"]').click(); document.querySelector('[data-filter="motion"]').click();`);
  await wait(200);
  await evaluate(`document.querySelector('#workGrid .card:not(.is-hidden) video').closest('.card').click()`);
  await wait(350);
  check('working video opens with playback controls', await evaluate(`!!document.querySelector('#viewerMedia video[controls]')`));
  const playback = await evaluate(`(async () => { const v = document.querySelector('#viewerMedia video'); v.muted = true; await v.play(); await new Promise(r => setTimeout(r, 350)); return {time: v.currentTime, width: v.videoWidth, error: !!v.error}; })()`);
  check('video decodes and plays', playback.width > 0 && playback.time > 0 && !playback.error, playback);
  await evaluate(`document.getElementById('workViewer').close(); document.querySelector('[data-filter="video"]').click(); [...document.querySelectorAll('#workGrid .card')].find(c => c.getAttribute('href') === 'assets/videos/video-01.mp4').click(); document.querySelector('#viewerMedia video').src = 'assets/videos/intentionally-missing-test.mp4';`);
  await wait(500);
  const missing = await evaluate(`({open: document.getElementById('workViewer').open, notice: !document.getElementById('viewerNotice').hidden, image: !!document.querySelector('#viewerMedia img'), title: document.getElementById('viewerTitle').textContent})`);
  check('failed video gives cover, notice and retry', missing.open && missing.notice && missing.image && await evaluate(`!document.getElementById('viewerRetry').hidden`), missing);
  await evaluate(`document.getElementById('viewerRetry').click()`);
  const retried = await evaluate(`(async () => { const v = document.querySelector('#viewerMedia video'); v.muted = true; await v.play(); await new Promise(r => setTimeout(r, 200)); return {time: v.currentTime, width: v.videoWidth, error: !!v.error}; })()`);
  check('retry loads the recovered editing reel', retried.width > 0 && retried.time > 0 && !retried.error, retried);
  await evaluate(`document.getElementById('workViewer').close()`);

  for (const work of JSON.parse(fs.readFileSync('data/works.json', 'utf8')).works.filter(w => w.type === 'video')) {
    await evaluate(`document.querySelector('[data-filter="all"]').click(); [...document.querySelectorAll('#workGrid .card')].find(c => c.getAttribute('href') === ${JSON.stringify(work.src)}).click();`);
    const decoded = await evaluate(`(async () => { const video = document.querySelector('#viewerMedia video'); video.muted = true; return await Promise.race([(async () => { await video.play(); await new Promise(r => setTimeout(r, 200)); const info = {time: video.currentTime, width: video.videoWidth, duration: video.duration, error: !!video.error}; video.currentTime = Math.min(video.duration / 2, 2); await new Promise(r => setTimeout(r, 200)); info.seek = video.currentTime; return info; })(), new Promise(r => setTimeout(() => r({timeout:true}),8000))]); })()`);
    check(`${work.id}: video decodes, plays and seeks`, decoded.width > 0 && decoded.time > 0 && decoded.seek > 0 && !decoded.error, decoded);
    await evaluate(`document.getElementById('workViewer').close()`);
  }

  await send('Page.navigate', {url: base + '/#project=w-10'});
  await wait(700);
  check('shared project URL opens the correct work', await evaluate(`document.getElementById('workViewer').open && document.getElementById('viewerOriginal').getAttribute('href') === 'assets/images/retouch/desert-whale.jpg' && document.getElementById('viewerDescription').textContent.length > 50`));
  await evaluate(`document.getElementById('workViewer').close(); document.querySelector('#galleryTrack [data-open-work="w-14"]').click();`);
  await wait(1000);
  check('selecting another gallery work first brings it into focus',await evaluate(`!document.getElementById('workViewer').open && document.getElementById('galleryViewport').dataset.activeWork==='w-14'`));
  await evaluate(`document.querySelector('#galleryTrack .is-current').click()`);
  check('hero artwork opens its project with notes', await evaluate(`document.getElementById('workViewer').open && location.hash === '#project=w-14' && document.getElementById('viewerDetails').children.length === 2`));
  await evaluate(`document.getElementById('workViewer').close()`);

  await viewport(390, 844, 'zh');
  await scrollGallery(0);
  const beforeTouch=await galleryState();
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:195,y:600}]});
  for(let y=580;y>=170;y-=20){
    await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:195,y}]});await wait(20);
  }
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(1000);
  const afterTouch=await galleryState();
  check('mobile vertical swipe drives the pinned gallery without opening work',afterTouch.position>beforeTouch.position+.4 && await evaluate(`!document.getElementById('workViewer').open`),afterTouch);
  await scrollGallery(0);
  await evaluate(`document.getElementById('navToggle').click()`);
  check('mobile menu locks background and moves focus', await evaluate(`document.getElementById('navToggle').getAttribute('aria-expanded') === 'true' && document.querySelector('main').inert && document.getElementById('navLinks').contains(document.activeElement)`));
  await shot('mobile-menu');
  await send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape'});
  check('Escape restores menu focus and page scrolling', await evaluate(`document.getElementById('navToggle').getAttribute('aria-expanded') === 'false' && !document.querySelector('main').inert && document.activeElement.id === 'navToggle'`));
  await evaluate(`document.querySelector('#work').scrollIntoView(); document.querySelector('#workGrid .card').click()`);
  await wait(250);
  await shot('mobile-viewer');
  check('mobile viewer fits viewport', await evaluate(`(() => { const r = document.getElementById('workViewer').getBoundingClientRect(); return r.x >= 0 && r.right <= innerWidth && r.height <= innerHeight; })()`));
  await evaluate(`document.getElementById('workViewer').close()`);

  await viewport(1280,800,'en',true);
  const reducedWork = await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`);
  /* The index no longer butts straight against the exhibition: a seam of its
     own height sits between them. What must still hold is that nothing is
     reserved for a pin — the two sections meet with only that seam between. */
  check('reduced motion removes pinning and long scroll spacer',await evaluate(`(() => {
    const seam = document.querySelector('.seam--wash');
    const between = seam ? seam.offsetHeight : 0;
    return !CCSGallery.getScrollTrigger()
      && !document.querySelector('.pin-spacer')
      && Math.abs(work.offsetTop-(hero.offsetTop+hero.offsetHeight+between))<10
      && [...document.querySelectorAll('.exhibit')].every(el => getComputedStyle(el).transitionDuration === '0s');
  })()`));
  await evaluate(`document.getElementById('galleryNext').click()`); await wait(150);
  check('reduced motion retains manual project navigation',reducedWork!==await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`));
  await viewport(844,390);
  check('short landscape viewport uses unpinned manual browsing',await evaluate(`!CCSGallery.getScrollTrigger() && !document.querySelector('.pin-spacer')`));
  await send('Network.enable');
  await send('Network.setBlockedURLs',{urls:['*gsap.min.js*','*ScrollTrigger.min.js*']});
  await viewport(1280,800);
  const noGSAP=await galleryState();
  await evaluate(`document.getElementById('galleryNext').click()`); await wait(250);
  check('missing animation library falls back to working manual gallery',!noGSAP.pin && !await evaluate(`!!window.gsap`) && noGSAP.id!==await evaluate(`document.getElementById('galleryViewport').dataset.activeWork`));
  await send('Network.setBlockedURLs',{urls:[]});
  await send('Emulation.setScriptExecutionDisabled',{value:true});
  await send('Page.navigate',{url:base}); await wait(500);
  await send('Emulation.setScriptExecutionDisabled',{value:false});
  check('without JS, biography and direct video fallback remain available',await evaluate(`getComputedStyle(document.querySelector('.about__lead')).opacity === '1' && !!document.querySelector('.no-script a[href$=".mp4"]')`));
  check('no uncaught JavaScript exceptions', exceptions.length === 0, exceptions);
} finally {
  socket.close();
  await fetch(`${debug}/json/close/${target.id}`);
}
console.log(`${checks - failures}/${checks} browser checks passed`);
process.exitCode = failures ? 1 : 0;
