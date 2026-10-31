/* Chapter handoffs use their own layers; they never move a sticky container.
   The section-level choreography now lives in js/seam.js, which owns the
   seams, the rail and every descent. This file keeps two jobs only: the
   interruptible curtain between chapters, and the exhibition's exit. */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  var reduce=matchMedia('(prefers-reduced-motion: reduce)'), navigation, installed=false;
  var veil=document.createElement('div');veil.className='chapter-veil';veil.hidden=true;veil.setAttribute('aria-hidden','true');document.body.appendChild(veil);
  function targetTop(target) {
    if(target.id==='hero' && window.CCSGallery && CCSGallery.getScrollTrigger()) return CCSGallery.getScrollTrigger().start;
    return Math.max(0,target.getBoundingClientRect().top+scrollY-document.querySelector('.nav').offsetHeight);
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest('.nav a[href^="#"],.entrance__foot a,.exhibition__index,.footer__name,.rail a[href^="#"]');
    if(!a || e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduce.matches)return;
    var target=document.getElementById(a.hash.slice(1));if(!target)return;
    e.preventDefault();if(navigation)navigation.kill();veil.hidden=false;
    gsap.set(veil,{scaleY:0,transformOrigin:'bottom'});
    navigation=gsap.timeline({onComplete:function(){veil.hidden=true;navigation=null;}})
      .to(veil,{scaleY:1,duration:.26,ease:'power3.inOut'})
      .call(function(){
        window.scrollTo({top:targetTop(target),behavior:'instant'});ScrollTrigger.update();
        if(location.hash!==a.hash)history.pushState(null,'',a.hash);
        target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
        target.addEventListener('blur',function(){target.removeAttribute('tabindex');},{once:true});
      })
      .set(veil,{transformOrigin:'top'})
      .to(veil,{scaleY:0,duration:.34,ease:'power3.inOut'});
  });
  function cancelNavigation(){if(navigation){navigation.kill();navigation=null;veil.hidden=true;}}
  document.addEventListener('wheel',cancelNavigation,{passive:true});
  document.addEventListener('touchstart',cancelNavigation,{passive:true});
  if(reduce.addEventListener)reduce.addEventListener('change',cancelNavigation);

  function install(){
    if(installed || !window.CCSGallery || !CCSGallery.getScrollTrigger())return;
    installed=true;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',function(){
      var gallery=function(){return CCSGallery.getScrollTrigger();};
      var shell=document.querySelector('.exhibition-scroll-shell');
      if(!shell)return;
      // Arrival: the whole stage climbs out of the paper as the pin begins.
      gsap.fromTo('.chapter-arrival',{y:44,scale:.94,opacity:.35},{y:0,scale:1,opacity:1,ease:'none',scrollTrigger:{id:'chapter-gallery-enter',trigger:shell,start:function(){return gallery()?gallery().start-innerHeight*.8:0;},end:function(){return gallery()?gallery().start:1;},scrub:true}});
      // Departure: the camera pushes into the work rather than shrinking it,
      // so the dark chapter ends by opening — which is the aperture the wash
      // seam underneath continues.
      gsap.fromTo('.chapter-departure',{y:0,scale:1,opacity:1},{yPercent:-5,scale:1.055,opacity:.22,ease:'none',immediateRender:false,scrollTrigger:{id:'chapter-gallery-exit',trigger:shell,start:function(){return gallery()?gallery().end:0;},end:function(){return gallery()?gallery().end+innerHeight*.7:1;},scrub:true}});
      // The caption is the page, not the image: it lifts off earlier and
      // travels further, so the exhibition and its label separate on exit.
      gsap.fromTo('.exhibition__info',{y:0,opacity:1},{y:-56,opacity:0,ease:'none',immediateRender:false,scrollTrigger:{id:'chapter-caption-exit',trigger:shell,start:function(){return gallery()?gallery().end:0;},end:function(){return gallery()?gallery().end+innerHeight*.45:1;},scrub:true}});
    });
    ScrollTrigger.refresh();
  }
  document.addEventListener('works:render',install);install();
})();
