/* Native scrolling is the exhibition's single playhead. No wheel interception. */
(function () {
  'use strict';
  var stage = document.getElementById('galleryViewport');
  if (!stage) return;
  var hero = document.getElementById('hero');
  var track = document.getElementById('galleryTrack');
  var title = document.getElementById('galleryTitle');
  var meta = document.getElementById('galleryMeta');
  var open = document.getElementById('galleryOpen');
  var count = document.getElementById('galleryPosition');
  var progress = document.getElementById('galleryProgress');
  var hint = document.getElementById('galleryHint');
  var prev = document.getElementById('galleryPrev'), next = document.getElementById('galleryNext');
  var viewer = document.getElementById('workViewer');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var compact = matchMedia('(max-height: 539px)');
  var items = [], data, signature = '', active = -1;
  var playhead = { value: 0 }, motion, trigger, manualTween, shell;
  var width = stage.clientWidth, height = stage.clientHeight;
  var visible = true, drag = null, suppressClick = false;
  var focusAfterSeek = false, resizeTimer;
  var guide = document.createElementNS('http://www.w3.org/2000/svg','svg');
  guide.classList.add('helix-guide'); guide.setAttribute('aria-hidden','true');
  stage.insertBefore(guide,stage.firstChild);
  var guideWidth = -1, guideHeight = -1;
  function drawGuide() {
    if (guideWidth === width && guideHeight === height) return;
    guideWidth=width; guideHeight=height;
    guide.setAttribute('viewBox','0 0 '+width+' '+height); guide.replaceChildren();
    var radius=Math.min(width*.29,410), perspective=width<600?800:1200;
    function point(d,opposite) {
      var theta=d*Math.PI*.52+(opposite?Math.PI:0);
      var z=(Math.cos(theta)-1)*(width<600?200:370), scale=perspective/(perspective-z);
      return [(width/2+Math.sin(theta)*radius*scale).toFixed(2),(height/2+d*height*(width<600?.38:.32)*scale).toFixed(2)];
    }
    function path(d) {var el=document.createElementNS(guide.namespaceURI,'path');el.setAttribute('d',d);guide.appendChild(el);}
    for(var side=0;side<2;side++) {
      var d='';for(var k=0;k<=100;k++){var p=point(-4+k*.08,side);d+=(k?'L':'M')+p.join(',');}path(d);
    }
    for(var rung=-4;rung<=4;rung+=.45){var a=point(rung,0),b=point(rung,1);path('M'+a.join(',')+'L'+b.join(','));}
  }
  var hasGSAP = !!(window.gsap && window.ScrollTrigger);
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function zh() { return window.CCSI18n && CCSI18n.get() === 'zh'; }
  function translate(el, text) {
    if (window.CCSI18n) CCSI18n.forget(el);
    el.textContent = text;
    if (window.CCSI18n) CCSI18n.apply(el.parentElement);
  }
  function mediaState() {
    track.querySelectorAll('video').forEach(function (video) {
      var shouldPlay = Number(video.closest('.exhibit').dataset.index) === active && visible && !document.hidden && !viewer.open && !reduce.matches;
      if (shouldPlay && video.paused) {
        var playback = video.play();
        if (playback && playback.catch) playback.catch(function () {});
      } else if (!shouldPlay && !video.paused) video.pause();
    });
  }
  function caption() {
    if (!items[active]) return;
    var work = items[active];
    translate(title, work.title);
    var category = (data.categories || []).find(function (c) { return c.id === work.category; });
    translate(meta, category ? category.label : work.category || '');
    open.href = work.src; open.dataset.openWork = work.id;
    count.textContent = zh() ? '第 ' + (active+1) + ' 件，共 ' + items.length + ' 件' : (active+1) + ' of ' + items.length;
    stage.dataset.activeWork = work.id;
    prev.disabled = active === 0; next.disabled = active === items.length - 1;
    Array.from(track.children).forEach(function (link, i) {
      link.tabIndex = i === active ? 0 : -1;
      link.setAttribute('aria-hidden', String(i !== active));
      link.classList.toggle('is-current', i === active);
    });
    mediaState();
  }
  function paint() {
    drawGuide();
    var position = clamp(playhead.value, 0, Math.max(0, items.length - 1));
    var selected = Math.round(position);
    if (selected !== active) { active = selected; caption(); }
    Array.from(track.children).forEach(function (link, i) {
      var distance = i - position, away = Math.abs(distance);
      // A vertical helix: each artwork has a height and an angle around
      // the same upright axis. Scroll rotates the helix and moves its camera.
      var theta = distance * Math.PI * .52;
      var radius = Math.min(width * (width < 600 ? .25 : .29), 410);
      var x = Math.sin(theta) * radius;
      var y = distance * height * (width < 600 ? .38 : .32);
      var z = (Math.cos(theta) - 1) * (width < 600 ? 200 : 370);
      var angle = -Math.sin(theta) * 32;
      // The current work owns the light. Neighbours stay legible enough to
      // read the helix, dim enough that they never compete with the focus.
      var envelope = clamp((3.2 - away) / 1.1, 0, 1);
      var focus = clamp(1 - away * .46, 0, 1);
      var opacity = envelope * (.15 + .85 * focus * focus);
      var scale = 1 - Math.min(away, 3) * .05;
      link.style.transform = 'translate(-50%,-50%) translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,' + z.toFixed(2) + 'px) scale(' + scale.toFixed(3) + ') rotateY(' + angle.toFixed(2) + 'deg)';
      link.style.opacity = opacity.toFixed(3);
      link.style.zIndex = String(1000 + Math.round(z));
      link.style.pointerEvents = away <= 1.05 && opacity>.3 ? 'auto' : 'none';
    });
    if (progress) progress.style.transform = 'scaleX(' + ((position + 1) / Math.max(1, items.length)) + ')';
    stage.dataset.scrollPosition = position.toFixed(3);
  }
  function labels() {
    stage.setAttribute('aria-label',zh() ? '上下捲動旋轉垂直螺旋作品展覽，亦可使用方向鍵' : 'Scroll to rotate the vertical artwork helix, or use arrow keys');
    prev.setAttribute('aria-label',zh() ? '上一件作品' : 'Previous work');
    next.setAttribute('aria-label',zh() ? '下一件作品' : 'Next work');
    if (hint) hint.textContent = trigger ? (zh() ? '捲動，旋轉作品 ↓' : 'Scroll to rotate ↓') : (zh() ? '左右拖動，探索作品' : 'Drag to explore');
    caption();
  }
  function teardown() {
    if (manualTween) { manualTween.kill(); manualTween = null; }
    if (trigger) { trigger.kill(true); trigger = null; }
    if (motion) { motion.kill(); motion = null; }
    hero.classList.remove('is-scroll-exhibition');
    if (shell) { shell.before(hero); shell.remove(); shell=null; }
  }
  function navHeight() { return document.querySelector('.nav').offsetHeight; }
  function setup() {
    var wasPinned = !!trigger, oldPosition = playhead.value;
    var wasInside = trigger && scrollY >= trigger.start && scrollY <= trigger.end;
    teardown();
    if (hasGSAP && !reduce.matches && !compact.matches && items.length > 1) {
      shell=document.createElement('div');shell.className='exhibition-scroll-shell scene is-live';shell.dataset.scene='vertical-exhibition';shell.id='exhibitionScene';
      hero.before(shell);shell.appendChild(hero);
      hero.classList.add('is-scroll-exhibition');
      function distance() { return (items.length - 1) * Math.max(240, innerHeight * .38); }
      shell.style.height=(hero.offsetHeight+distance())+'px';
      motion = gsap.fromTo(playhead, {value:0}, {
        value:items.length - 1, ease:'none', duration:1, paused:true,
        onUpdate:paint,
        scrollTrigger:{
          id:'exhibition-scroll', trigger:shell, start:function () { return shell.getBoundingClientRect().top+scrollY-navHeight(); },
          end:function () { return '+=' + distance(); },
          scrub:.45, refreshPriority:5,
          onRefresh:function () { shell.style.height=(hero.offsetHeight+distance())+'px'; width = stage.clientWidth; height = stage.clientHeight; paint(); },
          onScrubComplete:function () {
            if (focusAfterSeek && track.children[active]) track.children[active].focus({preventScroll:true});
            focusAfterSeek = false;
          }
        }
      });
      trigger = motion.scrollTrigger;
      width = stage.clientWidth; height = stage.clientHeight;
      if (wasInside) {
        window.scrollTo({top:trigger.start + oldPosition / (items.length - 1) * (trigger.end - trigger.start), behavior:'instant'});
        trigger.update();
      }
    } else {
      playhead.value = clamp(Math.round(oldPosition),0,Math.max(0,items.length - 1));
      if (wasPinned && wasInside) window.scrollTo({top:Math.max(0,hero.offsetTop-navHeight()),behavior:'instant'});
      width = stage.clientWidth; height = stage.clientHeight; paint();
    }
    labels();
  }
  function goTo(index, keyboard) {
    if (!items.length) return;
    index = clamp(index,0,items.length - 1);
    focusAfterSeek = !!keyboard;
    if (trigger) {
      // Controls and touch gestures seek the same native scroll playhead as the wheel.
      window.scrollTo({top:trigger.start + index / (items.length - 1) * (trigger.end - trigger.start),behavior:'instant'});
      trigger.update();
      if (Math.abs(playhead.value-index) < .001 && keyboard) track.children[index].focus({preventScroll:true});
    } else if (hasGSAP && !reduce.matches) {
      if (manualTween) manualTween.kill();
      manualTween = gsap.to(playhead,{value:index,duration:.65,ease:'power3.out',onUpdate:paint,onComplete:function () {
        if (keyboard) track.children[index].focus({preventScroll:true});
      }});
    } else {
      playhead.value = index; paint();
      if (keyboard) track.children[index].focus({preventScroll:true});
    }
  }
  function render(nextData) {
    data = nextData;
    var selected = data.works.filter(function (w) { return w.featured && w.src; });
    if (!selected.length) selected = data.works.filter(function (w) { return w.src; }).slice(0,8);
    var first = selected.findIndex(function (w) { return w.id === 'w-10'; });
    if (first > 0) selected = selected.slice(first).concat(selected.slice(0,first));
    var nextSignature = JSON.stringify(selected);
    // Language switches rebuild the index but must not tear down the pinned exhibition.
    if (signature === nextSignature) { labels(); return; }
    var previous = items[active] && items[active].id;
    teardown(); signature = nextSignature; items = selected;
    track.querySelectorAll('video').forEach(function (v) { v.pause(); v.removeAttribute('src'); v.load(); });
    if (window.CCSI18n) CCSI18n.forget(track);
    track.replaceChildren(); active = -1;
    playhead.value = Math.max(0,items.findIndex(function (w) { return w.id === previous; }));
    document.getElementById('livingGallery').hidden = !items.length;
    items.forEach(function (work,i) {
      var link = document.createElement('a');
      link.className = 'exhibit'; link.href = work.src;
      link.dataset.openWork = work.id; link.dataset.index = i;
      link.draggable = false; link.setAttribute('aria-haspopup','dialog'); link.setAttribute('aria-label',work.title);
      link.style.setProperty('--ratio',work.width && work.height ? work.width / work.height : 1.5);
      var media;
      if (work.type === 'video') {
        media = document.createElement('video'); media.src = work.src;
        if (work.poster) media.poster = work.poster;
        media.muted = true; media.loop = true; media.playsInline = true; media.preload = 'none';
        media.addEventListener('loadedmetadata',function () { if (media.videoWidth) link.style.setProperty('--ratio',media.videoWidth/media.videoHeight); });
        media.addEventListener('error',function () {
          if (!work.poster) return;
          var image = document.createElement('img'); image.src = work.poster; image.alt = work.title;
          media.replaceWith(image);
        },{once:true});
      } else {
        media = document.createElement('img'); media.src = work.src; media.alt = work.alt || work.title;
        media.decoding = 'async'; media.draggable = false;
        if (work.width && work.height) { media.width = work.width; media.height = work.height; }
        if (i > 3) media.loading = 'lazy';
        media.addEventListener('load',function () { if (media.naturalWidth) link.style.setProperty('--ratio',media.naturalWidth/media.naturalHeight); });
      }
      link.append(media); track.append(link);
      link.addEventListener('click',function (e) {
        if (i !== active && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); goTo(i); }
      });
    });
    setup(); paint();
  }
  prev.addEventListener('click',function () { goTo(active - 1); });
  next.addEventListener('click',function () { goTo(active + 1); });
  stage.addEventListener('keydown',function (e) {
    if (!items.length || ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key)<0) return;
    e.preventDefault(); goTo(active + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1),true);
  });
  stage.addEventListener('pointerdown',function (e) {
    if (e.button !== 0 || !items.length) return;
    suppressClick = false; drag = {id:e.pointerId,x:e.clientX,y:e.clientY,start:playhead.value,moved:false};
    if (manualTween) manualTween.kill();
  });
  stage.addEventListener('pointermove',function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    var dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    if (!drag.moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { drag=null; return; }
    if (Math.abs(dx) > 8) {
      drag.moved = true; suppressClick = true;
      stage.classList.add('is-dragging');
      if (!stage.hasPointerCapture(e.pointerId)) stage.setPointerCapture(e.pointerId);
      var position = clamp(drag.start-dx/(width*.62),0,items.length-1);
      if (trigger) {
        window.scrollTo({top:trigger.start + position/(items.length-1)*(trigger.end-trigger.start),behavior:'instant'});
        trigger.update();
        var scrub = trigger.getTween(); if (scrub) scrub.progress(1);
      } else { playhead.value=position; paint(); }
    }
  });
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    var moved = drag.moved, delta = e.clientX-drag.x, start = drag.start;
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    drag=null; stage.classList.remove('is-dragging');
    if (moved) {
      goTo(Math.abs(delta)>35 && e.type!=='pointercancel' ? Math.round(start)+(delta<0?1:-1) : Math.round(playhead.value));
      setTimeout(function () { suppressClick=false; },0);
    }
  }
  stage.addEventListener('pointerup',end); stage.addEventListener('pointercancel',end);
  stage.addEventListener('click',function (e) { if (suppressClick) {e.preventDefault();e.stopPropagation();} },true);
  document.addEventListener('works:render',function () { if (window.CCSWorks) render(CCSWorks.state.data); });
  document.addEventListener('i18n:change',labels);
  document.addEventListener('visibilitychange',mediaState);
  new MutationObserver(mediaState).observe(viewer,{attributes:true,attributeFilter:['open']});
  if ('IntersectionObserver' in window) new IntersectionObserver(function (entries) { visible=entries[0].isIntersecting; mediaState(); }).observe(stage);
  if ('ResizeObserver' in window) new ResizeObserver(function () { width=stage.clientWidth; height=stage.clientHeight; paint(); }).observe(stage);
  function preferenceChanged() { clearTimeout(resizeTimer); resizeTimer=setTimeout(function () {setup();mediaState();},100); }
  if (reduce.addEventListener) reduce.addEventListener('change',preferenceChanged);
  if (compact.addEventListener) compact.addEventListener('change',preferenceChanged);
  window.CCSGallery = {render:render,goTo:goTo,getScrollTrigger:function () {return trigger;},getPosition:function () {return playhead.value;}};
})();
