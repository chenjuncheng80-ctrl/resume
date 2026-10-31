/* Intrinsic-ratio filmstrip: compositor motion, drag, keyboard and pause. */
(function () {
  'use strict';
  var viewport = document.getElementById('galleryViewport');
  if (!viewport) return;
  var track = document.getElementById('galleryTrack'), pause = document.getElementById('galleryPause');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var animation, cycle = 0, offset = 0, userPaused = reduce.matches, hovering = false;
  var focused = false, visible = true, dragging = null, moved = false;
  function zh() { return window.CCSI18n && CCSI18n.get() === 'zh'; }
  function current() { return animation && cycle ? -((Number(animation.currentTime) || 0) / 1000 * 30 % cycle) : offset; }
  function sync() {
    var modal = document.getElementById('workViewer');
    var stop = userPaused || hovering || focused || dragging || !visible || document.hidden || (modal && modal.open);
    if (animation) stop ? animation.pause() : animation.play();
    pause.textContent = userPaused ? (zh() ? '播放' : 'Play') : (zh() ? '暫停' : 'Pause');
    pause.setAttribute('aria-pressed', String(userPaused));
    viewport.setAttribute('aria-label', zh() ? '拖動或使用左右方向鍵瀏覽精選作品' : 'Drag or use arrow keys to explore featured work');
    document.getElementById('galleryPrev').setAttribute('aria-label', zh() ? '前面的作品' : 'Previous works');
    document.getElementById('galleryNext').setAttribute('aria-label', zh() ? '後面的作品' : 'Next works');
  }
  function seek(value) {
    offset = cycle ? -((-value % cycle + cycle) % cycle) : 0;
    if (animation) animation.currentTime = -offset / 30 * 1000;
    else track.style.transform = 'translateX(' + offset + 'px)';
  }
  function measure() {
    var first = track.firstElementChild, copy = track.querySelector('[data-clone]'), previous = current();
    if (animation) { animation.cancel(); animation = null; }
    if (!first || !copy) return;
    cycle = copy.offsetLeft - first.offsetLeft;
    if (!cycle) return;
    if (track.animate) animation = track.animate([{ transform:'translateX(0px)' },{ transform:'translateX(-' + cycle + 'px)' }], { duration:cycle / 30 * 1000, iterations:Infinity, easing:'linear' });
    seek(previous); sync();
  }
  function render(data) {
    if (!data) return;
    if (window.CCSI18n) CCSI18n.forget(track);
    if (animation) { animation.cancel(); animation = null; }
    offset = 0; track.replaceChildren();
    var selected = data.works.filter(function (w) { return w.featured && (w.type !== 'video' || w.poster); });
    if (!selected.length) selected = data.works.filter(function (w) { return w.type !== 'video' || w.poster; }).slice(0,8);
    document.getElementById('livingGallery').hidden = !selected.length;
    if (!selected.length) return;
    var sequence = selected.slice();
    while (sequence.length < 6) sequence = sequence.concat(selected);
    [false,true].forEach(function (clone) {
      sequence.forEach(function (work,index) {
        var link = document.createElement('a'); link.className = 'reel__item';
        link.href = work.src; link.setAttribute('data-open-work',work.id); link.setAttribute('aria-haspopup','dialog'); link.draggable = false;
        link.style.setProperty('--ratio',work.width && work.height ? work.width / work.height : 1.5);
        link.style.transform = 'translateY(' + (index % 3 === 0 ? -20 : index % 3 === 1 ? 18 : 0) + 'px)';
        if (clone) { link.dataset.clone = 'true'; link.setAttribute('aria-hidden','true'); link.tabIndex = -1; }
        var img = document.createElement('img'); img.src = work.type === 'video' ? work.poster : work.src;
        img.alt = work.alt || work.title; img.draggable = false; img.decoding = 'async';
        if (index > 3 || clone) img.loading = 'lazy';
        if (work.width && work.height) { img.width = work.width; img.height = work.height; }
        if (!(work.width && work.height) && work.type !== 'video') img.addEventListener('load',function () { link.style.setProperty('--ratio',img.naturalWidth / img.naturalHeight); measure(); });
        var caption = document.createElement('div'); caption.className = 'reel__caption';
        var title = document.createElement('span'); title.textContent = work.title;
        var arrow = document.createElement('span'); arrow.textContent = work.type === 'video' ? '▷' : '↗'; arrow.setAttribute('aria-hidden','true');
        caption.append(title,arrow); link.append(img,caption); track.append(link);
      });
    });
    if (window.CCSI18n) CCSI18n.apply(track);
    requestAnimationFrame(measure);
  }
  pause.addEventListener('click',function () { userPaused = !userPaused; sync(); });
  function step(direction) { userPaused = true; seek(current() - direction * Math.min(viewport.clientWidth * .65,620)); sync(); }
  document.getElementById('galleryPrev').addEventListener('click',function () { step(-1); });
  document.getElementById('galleryNext').addEventListener('click',function () { step(1); });
  viewport.addEventListener('keydown',function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  viewport.addEventListener('pointerenter',function (e) { if (e.pointerType === 'mouse') { hovering = true; sync(); } });
  viewport.addEventListener('pointerleave',function () { hovering = false; sync(); });
  viewport.addEventListener('focusin',function (e) {
    focused = true;
    var link = e.target.closest('.reel__item');
    if (link) { var x = link.offsetLeft + current(); if (x < 0 || x + link.offsetWidth > viewport.clientWidth) seek(-(link.offsetLeft - 20)); viewport.scrollLeft = 0; }
    sync();
  });
  viewport.addEventListener('focusout',function () { setTimeout(function () { focused = viewport.contains(document.activeElement); sync(); },0); });
  viewport.addEventListener('pointerdown',function (e) { if (e.button !== 0) return; moved = false; dragging = {id:e.pointerId,x:e.clientX,y:e.clientY,offset:current()}; sync(); });
  viewport.addEventListener('pointermove',function (e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    var dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    if (!moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { dragging = null; sync(); return; }
    if (Math.abs(dx) > 7) { moved = true; userPaused = true; viewport.classList.add('is-dragging'); if (!viewport.hasPointerCapture(e.pointerId)) viewport.setPointerCapture(e.pointerId); seek(dragging.offset + dx); sync(); }
  });
  function end(e) { if (!dragging || dragging.id !== e.pointerId) return; if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId); dragging = null; viewport.classList.remove('is-dragging'); sync(); }
  viewport.addEventListener('pointerup',end); viewport.addEventListener('pointercancel',end);
  viewport.addEventListener('click',function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } },true);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('works:render',function () { if (window.CCSWorks) render(CCSWorks.state.data); });
  document.addEventListener('works:ratio',function (e) { track.querySelectorAll('[data-open-work]').forEach(function (link) { if (link.dataset.openWork === e.detail.id) link.style.setProperty('--ratio',e.detail.ratio); }); measure(); });
  document.addEventListener('i18n:change',sync);
  var viewer = document.getElementById('workViewer');
  if (viewer) new MutationObserver(sync).observe(viewer,{attributes:true,attributeFilter:['open']});
  if ('IntersectionObserver' in window) new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; sync(); }).observe(viewport);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(viewport); else window.addEventListener('resize',measure);
  if (reduce.addEventListener) reduce.addEventListener('change',function () { userPaused = reduce.matches; sync(); });
  window.CCSGallery = {render:render,pause:function () {userPaused = true;sync();}};
})();
