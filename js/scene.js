/* An original wire sculpture and real portfolio images; no reference-site assets. */
(function () {
  'use strict';
  var root = document.getElementById('entrance'), svg = document.getElementById('wireSculpture');
  if (!root || !svg) return;
  var ns = 'http://www.w3.org/2000/svg';
  function point(u,v) {
    var radius=142+49*Math.cos(v), x=radius*Math.cos(u), y=radius*Math.sin(u), z=49*Math.sin(v);
    var yy=y*.63-z*.78, zz=y*.78+z*.63;
    var xx=x*.91-yy*.41; yy=x*.41+yy*.91;
    var p=600/(600-zz); return [xx*p,yy*p,zz];
  }
  for(var ring=0;ring<34;ring++) {
    var d='';
    for(var step=0;step<=90;step++) {
      var p=point(ring/34*Math.PI*2,step/90*Math.PI*2);
      d+=(step?'L':'M')+p[0].toFixed(2)+','+p[1].toFixed(2);
    }
    var path=document.createElementNS(ns,'path');path.setAttribute('d',d+'Z');
    path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','.65');svg.appendChild(path);
  }
  for(var latitude=0;latitude<12;latitude++) {
    var line='';
    for(var segment=0;segment<=120;segment++) {
      var q=point(segment/120*Math.PI*2,latitude/12*Math.PI*2);
      line+=(segment?'L':'M')+q[0].toFixed(2)+','+q[1].toFixed(2);
    }
    var curve=document.createElementNS(ns,'path');curve.setAttribute('d',line);curve.setAttribute('stroke','currentColor');curve.setAttribute('stroke-width','.5');svg.appendChild(curve);
  }
  var signature='', sceneTimeline;
  function populate() {
    if(!window.CCSWorks || !CCSWorks.state.data)return;
    var works=CCSWorks.state.data.works.filter(function(w){return w.featured && (w.type!=='video'||w.poster);}).slice(0,4);
    var key=works.map(function(w){return w.id;}).join();if(key===signature)return;signature=key;
    var planes=document.getElementById('scenePlanes');planes.replaceChildren();
    works.forEach(function(w,i){var frame=document.createElement('div'),inner=document.createElement('div'),img=document.createElement('img');
      frame.className='scene-plane scene-plane--'+i;inner.className='scene-plane__inner';img.src=w.type==='video'?w.poster:w.src;img.alt='';img.decoding='async';
      inner.appendChild(img);frame.appendChild(inner);planes.appendChild(frame);
    });
    if(sceneTimeline) ScrollTrigger.refresh();
  }
  document.addEventListener('works:render',populate);populate();
  // Pointer parallax on the cut-out planes. Written to custom properties so it
  // composes with the scroll timeline (which owns the container's transform).
  (function () {
    var planes = document.getElementById('scenePlanes');
    var fine = matchMedia('(hover:hover) and (pointer:fine)');
    var calm = matchMedia('(prefers-reduced-motion: reduce)');
    if (!planes || !fine.matches || calm.matches) return;
    var frame = 0, px = 0, py = 0;
    root.addEventListener('pointermove', function (e) {
      var r = root.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width * 2 - 1;
      py = (e.clientY - r.top) / r.height * 2 - 1;
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        planes.style.setProperty('--px', px.toFixed(3));
        planes.style.setProperty('--py', py.toFixed(3));
      });
    });
    root.addEventListener('pointerleave', function () {
      planes.style.setProperty('--px', '0');
      planes.style.setProperty('--py', '0');
    });
  })();
  if(!window.gsap || !window.ScrollTrigger)return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (min-height: 540px)',function(){
    var shell=document.createElement('div');shell.className='entrance-scroll-shell scene is-live';shell.dataset.scene='identity-handoff';shell.id='identityScene';
    root.before(shell);shell.appendChild(root);
    root.classList.add('has-scene-motion');
    // The entrance starts at the document origin. Measuring its pinned bounds
    // during a later refresh can produce a negative start after the work pin.
    // Native sticky owns the entrance position. Animation refreshes must never
    // capture a fixed top from a partially scrolled/pinned scene.
    sceneTimeline=gsap.timeline({scrollTrigger:{id:'entrance-scroll',trigger:shell,start:0,end:function(){return '+='+shell.offsetHeight;},refreshPriority:10,scrub:true}});
    sceneTimeline.fromTo('.entrance__sculpture',{x:0,y:0,yPercent:-50,scale:1,rotation:-12,xPercent:-50,opacity:matchMedia('(max-width:600px)').matches?.55:.7},{scale:1.6,rotation:38,xPercent:-35,opacity:.08,ease:'none'},0)
      .fromTo('.entrance__identity',{x:0,y:0,yPercent:-50,opacity:1},{yPercent:-85,opacity:0,ease:'none'},0)
      .fromTo('.entrance__planes',{scale:1,rotation:0,opacity:1},{scale:1.08,rotation:-2,opacity:.4,ease:'none'},0)
      .fromTo('.entrance__foot',{opacity:1,y:0},{opacity:0,y:-20,ease:'none'},0);
    // This trigger is created before the work pin in page order when data arrives.
    ScrollTrigger.sort();ScrollTrigger.refresh();
    return function(){sceneTimeline=null;root.classList.remove('has-scene-motion');shell.before(root);shell.remove();};
  });
})();
