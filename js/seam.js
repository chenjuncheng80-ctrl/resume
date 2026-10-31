/* =========================================================
   Seams — the rail, the grain and the descent choreography
   ---------------------------------------------------------
   Three jobs, one idea: nothing on this page should start or
   stop abruptly.

   1. The rail is the only element that survives every seam,
      so the five chapters read as one document.
   2. Every element that arrives descends into place through a
      mask; titles are uncovered rather than faded, slates drop
      onto their strip. Content is never simply switched on.
   3. The character fields in the seams (js/ascii-ripple) are
      the material the chapters dissolve through.

   Content stays visible when motion is unavailable: every
   reveal animates *from* a hidden state with GSAP, and the CSS
   resting state is always the readable one.
   ========================================================= */
(function () {
  "use strict";

  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var CHAPTERS = Array.prototype.slice.call(document.querySelectorAll("[data-chapter]"));
  var grid = document.getElementById("workGrid");
  var items = [];
  var activeIndex = -1;
  var queued = false;
  var cardObserver = null;
  var choreographed = false;

  /* ---------- 1. the rail ---------------------------------- */
  function buildRail() {
    if (CHAPTERS.length < 3) return;
    var rail = document.createElement("nav");
    rail.className = "rail";
    rail.setAttribute("aria-label", "Chapters");

    CHAPTERS.forEach(function (chapter) {
      if (!chapter.id) return;
      var link = document.createElement("a");
      link.className = "rail__item";
      link.href = "#" + chapter.id;
      link.setAttribute("aria-label",
        (chapter.dataset.chapter || "") + " " + (chapter.dataset.chapterName || ""));

      var no = document.createElement("span");
      no.className = "rail__no";
      no.textContent = chapter.dataset.chapter || "";
      var tick = document.createElement("span");
      tick.className = "rail__tick";

      link.append(no, tick);
      rail.append(link);
      items.push({ el: link, chapter: chapter });
    });

    if (items.length) document.body.append(rail);
  }

  /* A chapter is current once its top has passed the upper third of the
     viewport. Pinned sections keep their top at the nav height for the
     whole length of the scene, so this holds throughout a pinned chapter. */
  function syncRail() {
    queued = false;
    if (!items.length) return;
    var line = window.innerHeight * 0.42;
    var next = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].chapter.getBoundingClientRect().top <= line) next = i;
    }
    if (next === activeIndex) return;
    activeIndex = next;
    items.forEach(function (item, i) {
      item.el.classList.toggle("is-active", i === next);
      if (i === next) item.el.setAttribute("aria-current", "true");
      else item.el.removeAttribute("aria-current");
    });
  }

  function onScroll() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(syncRail);
  }

  /* ---------- 2. the character fields -----------------------
     A canvas is wider than the sentence it is given, so the rig
     runs out of text partway across a row and fills the rest with
     loose glyphs — which reads as damage, not as texture. Repeat
     the sentence until it covers the full row, then rebuild. */
  function padFields() {
    Array.prototype.forEach.call(document.querySelectorAll("canvas[data-ascii-ripple]"), function (canvas) {
      var inst = canvas.__asciiRipple;
      if (!inst || !inst.text) return;
      if (inst.cols <= inst.text.length + 2) return;
      var sentence = String(inst.text);
      var padded = sentence;
      while (padded.length < inst.cols + 10) padded += sentence;
      inst.text = padded;
      inst.resize();
    });
  }

  /* ---------- 3. grain ------------------------------------- */
  function addGrain() {
    var layer = document.createElement("div");
    layer.className = "grain";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
  }

  /* ---------- 3. cards -------------------------------------
     works.js rebuilds the grid on data and language changes but never on
     filtering, so each card needs marking once. A card is entered the
     first time any part of it clears the fold; after that it stays. */
  function armCards() {
    if (!grid || !("IntersectionObserver" in window)) return;
    if (reduce && reduce.matches) return;

    cardObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-entered");
        cardObserver.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -8% 0px" });

    document.documentElement.classList.add("reveal-ready");
    scanCards();

    if (window.MutationObserver) {
      new MutationObserver(scanCards).observe(grid, { childList: true });
    }
  }

  function scanCards() {
    if (!cardObserver) return;
    Array.prototype.forEach.call(grid.querySelectorAll(".card:not(.is-entered)"), function (card) {
      cardObserver.observe(card);
    });
  }

  /* ---------- 4. descent ------------------------------------ */
  var MASK_HIDDEN = "inset(0% 0% 100% 0%)";
  var MASK_SHOWN = "inset(0% 0% 0% 0%)";

  function choreograph() {
    if (choreographed || !window.gsap || !window.ScrollTrigger) return;
    choreographed = true;
    gsap.registerPlugin(ScrollTrigger);

    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", function () {

      /* Chapter titles rise through a mask, line by line. The mask is the
         point: the words are not faded in, they are uncovered, which is how
         a page of type actually arrives. */
      document.querySelectorAll(".section__head").forEach(function (head) {
        var title = head.querySelector("h2");
        /* Only the title is wiped. A hard mask edge across a paragraph
           mid-reveal reads as a rendering fault, not as motion. */
        if (title) {
          gsap.fromTo(title,
            { "clip-path": MASK_HIDDEN, yPercent: 20, opacity: .001 },
            {
              "clip-path": MASK_SHOWN, yPercent: 0, opacity: 1, ease: "none",
              scrollTrigger: { trigger: head, start: "top 96%", end: "top 64%", scrub: .5 }
            });
        }
        var rest = Array.prototype.slice.call(head.children).filter(function (el) { return el !== title; });
        if (rest.length) {
          gsap.fromTo(rest,
            { y: 20, opacity: .001 },
            {
              y: 0, opacity: 1, ease: "none", stagger: .08,
              scrollTrigger: { trigger: head, start: "top 94%", end: "top 66%", scrub: .5 }
            });
        }
        gsap.fromTo(head, { "--head-rule": 0 }, {
          "--head-rule": 1, ease: "none",
          scrollTrigger: { trigger: head, start: "top 92%", end: "top 52%", scrub: .5 }
        });
      });

      /* Seam slates drop onto their strip from above — a caption falling
         onto a page rather than a heading rising out of one. Opposite
         direction to the titles, so the two gestures stay distinguishable. */
      document.querySelectorAll(".seam").forEach(function (seam) {
        var slate = seam.querySelector(".seam__slate");
        if (slate) {
          gsap.fromTo(slate.children,
            { y: -13, opacity: .001 },
            {
              y: 0, opacity: 1, ease: "none", stagger: .055,
              scrollTrigger: { trigger: seam, start: "top 97%", end: "top 56%", scrub: .45 }
            });
          var rule = slate.querySelector(".seam__rule");
          if (rule) {
            gsap.fromTo(rule, { scaleX: 0 }, {
              scaleX: 1, ease: "none",
              scrollTrigger: { trigger: seam, start: "top 92%", end: "top 50%", scrub: .5 }
            });
          }
        }
        /* The field drifts against the page, so the seam has depth instead
           of reading as a flat band of gradient. */
        var field = seam.querySelector(".seam__canvas");
        if (field) {
          gsap.fromTo(field, { yPercent: -7, opacity: .55 }, {
            yPercent: 0, opacity: 1, ease: "none", immediateRender: false,
            scrollTrigger: { trigger: seam, start: "top bottom", end: "top 35%", scrub: .7 }
          });
        }
      });

      /* Body copy and small furniture: a short lift, never a long fade.
         Anything that has to be read gets there within 120px of scroll. */
      document.querySelectorAll(
        ".about__story>p,.practice,.experience__list article,.work__toolbar,.contact__email,.contact__bottom"
      ).forEach(function (el) {
        gsap.fromTo(el, { y: 24, opacity: .3 }, {
          y: 0, opacity: 1, ease: "none", immediateRender: false,
          scrollTrigger: { trigger: el, start: "top 96%", end: "top 74%", scrub: .4 }
        });
      });

      /* The closing wordmark rises out of the bottom edge of the page —
         the last thing to arrive, and the largest. */
      var footerName = document.querySelector(".footer__name");
      if (footerName) {
        gsap.fromTo(footerName, { yPercent: 34, opacity: .001 }, {
          yPercent: 0, opacity: 1, ease: "none", immediateRender: false,
          scrollTrigger: { trigger: ".footer", start: "top bottom", end: "top 52%", scrub: .6 }
        });
      }
    });

    ScrollTrigger.refresh();
  }

  /* ---------- boot ------------------------------------------ */
  function boot() {
    buildRail();
    addGrain();
    armCards();
    padFields();
    syncRail();
    choreograph();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    /* The grid is measured in characters, so a resize re-breaks every row. */
    var refit;
    window.addEventListener("resize", function () {
      clearTimeout(refit);
      refit = setTimeout(padFields, 220);
    });
    /* The grid changes the page height, which moves every trigger below it. */
    document.addEventListener("works:render", onScroll);
    document.addEventListener("works:layout", onScroll);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { padFields(); onScroll(); }).catch(function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  /* Re-measure once the fonts and the first images are in. The reads
     above can only ever be as good as the layout at the time. */
  window.addEventListener("load", function () {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
    padFields();
    onScroll();
  });
})();
