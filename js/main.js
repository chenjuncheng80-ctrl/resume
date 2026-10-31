/* Content stays visible if motion is unavailable. */
(function () {
  'use strict';
  var year = document.getElementById('year'); if (year) year.textContent = new Date().getFullYear();
  var toggle = document.getElementById('navToggle'), links = document.getElementById('navLinks');
  function menu(open) { links.classList.toggle('is-open',open); toggle.setAttribute('aria-expanded',String(open)); document.querySelector('main').inert = open; document.querySelector('footer').inert = open; if (open) links.querySelector('a').focus(); }
  toggle.addEventListener('click',function () { menu(toggle.getAttribute('aria-expanded') !== 'true'); });
  links.addEventListener('click',function (e) { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown',function (e) {
    if (toggle.getAttribute('aria-expanded') !== 'true') return;
    if (e.key === 'Escape') { menu(false); toggle.focus(); }
    if (e.key === 'Tab') { var nodes = Array.from(document.querySelectorAll('.nav a,.nav button')), first = nodes[0], last = nodes[nodes.length-1]; if (e.shiftKey && document.activeElement === first) {e.preventDefault();last.focus();} else if (!e.shiftKey && document.activeElement === last) {e.preventDefault();first.focus();} }
  });
  window.addEventListener('resize',function () { if (innerWidth > 600) menu(false); });
  if ('IntersectionObserver' in window) { var navObserver = new IntersectionObserver(function (entries) { entries.forEach(function (entry) { if (entry.isIntersecting) links.querySelectorAll('a').forEach(function (a) { if (a.hash === '#'+entry.target.id) a.setAttribute('aria-current','location'); else a.removeAttribute('aria-current'); }); }); },{rootMargin:'-15% 0px -65% 0px'}); document.querySelectorAll('main>section').forEach(function (s) {navObserver.observe(s);}); }
  if (location.protocol !== 'file:') fetch('data/files.json',{cache:'no-store'}).then(function (r) {return r.ok ? r.json() : null;}).then(function (data) {var file=data && data.files && data.files.find(function (f) { return f.id === "f-resume"; }), src=typeof file==='string' ? file : file && (file.path || file.src); if (src && !/^(javascript|data):/i.test(src)) document.querySelectorAll('[data-resume]').forEach(function(a){a.href=src;});}).catch(function(){});
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',function () {
    gsap.to('.about__image',{y:-20,ease:'none',scrollTrigger:{trigger:'.about__body',start:'top bottom',end:'bottom top',scrub:true}});

  });
  var timer; function refresh(){clearTimeout(timer);timer=setTimeout(function(){ScrollTrigger.refresh();},120);}
  document.addEventListener('works:layout',refresh);document.addEventListener('i18n:change',refresh);window.addEventListener('load',refresh);if(document.fonts)document.fonts.ready.then(refresh);
})();
