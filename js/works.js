/* Renders the Selected Work grid from data/works.json.
   The cards used to be hard-coded in index.html; now the admin can add,
   reorder and remove them without touching markup.

   Which of the two data files wins depends on how the page was opened.

     file://  (index.html double-clicked)
              The browser refuses to fetch a local file — it rejects with
              "Failed to fetch". Only a <script> tag can read data here, so we
              use window.PORTFOLIO_WORKS from data/works.js and never touch the
              network. Side effect worth knowing: this copy is a snapshot. It
              does not see anything published through the admin, because that
              goes to GitHub, not to disk. Run sync.bat (or git pull) to update.

     http(s)  (deployed on Vercel)
              Fetch data/works.json live, with a cache-buster, so anything you
              published shows up on a plain refresh instead of whenever the CDN
              happens to revalidate data/works.js. Fall back to the same payload
              from data/works.js if that fetch ever fails.

   data/works.json is the source of truth; data/works.js is generated from it
   (tools/build_works_js.py, and by the admin on every publish), so the two are
   always identical — rendering from either is safe. */
(function () {
  "use strict";

  var GRID_ID = "workGrid";
  var FILTERS_ID = "workFilters";

  var state = { data: null, filter: "all" };
  var revealIO = null;
  var videoIO = null;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var viewer = document.getElementById("workViewer");
  var viewerIndex = 0;
  var viewerTrigger = null;
  var unavailable = {};
  var currentWork = null;
  var originalHash = null;

  function copyFor(work, field) {
    return (isChinese() && work[field + 'Zh']) || work[field] || '';
  }
  function descriptionFor(work) {
    return copyFor(work, 'description') || (isChinese() ? '一項持續探索中的創作。' : 'An exploration from my ongoing creative practice.');
  }
  function releaseMedia(box) {
    box.querySelectorAll('video').forEach(function (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
    box.replaceChildren();
  }

  function isChinese() { return window.CCSI18n && window.CCSI18n.get() === "zh"; }
  function visibleCards() {
    return Array.prototype.slice.call(document.querySelectorAll("#" + GRID_ID + " .card:not(.is-hidden)"));
  }
  function pausePreviews() {
    document.querySelectorAll("#" + GRID_ID + " video").forEach(function (video) { video.pause(); });
  }
  function updateCount() {
    var count = document.getElementById("workCount");
    if (!count || !state.data) return;
    var total = state.data.works.length;
    var visible = visibleCards().length;
    count.textContent = isChinese() ? visible + " / " + total + " 件作品" :
      (visible === total ? total + " works" : visible + " of " + total + " works");
  }

  function showWork(index) {
    var cards = visibleCards();
    var card = cards[index];
    if (!card || !viewer) return;
    viewerIndex = index;
    var work = state.data.works[Number(card.getAttribute("data-work-index"))];
    var box = document.getElementById("viewerMedia");
    var notice = document.getElementById("viewerNotice");
    currentWork = work;
    releaseMedia(box);
    notice.hidden = true;
    document.getElementById('viewerRetry').hidden = true;
    document.getElementById('viewerShareStatus').textContent = '';
    document.getElementById("viewerTitle").textContent = card.querySelector(".card__title").textContent;
    document.getElementById("viewerMeta").textContent = card.querySelector(".card__cat").textContent +
      (work.year ? " · " + work.year : "");
    document.getElementById("viewerPosition").textContent = (index + 1) + " / " + cards.length;
    document.getElementById("viewerPrev").disabled = index === 0;
    document.getElementById("viewerNext").disabled = index === cards.length - 1;
    document.getElementById('viewerDescription').textContent = descriptionFor(work);
    var details = document.getElementById('viewerDetails');
    details.replaceChildren();
    [['focus', isChinese() ? '創作重點' : 'Focus'], ['tools', isChinese() ? '工具 / 媒材' : 'Tools / medium']].forEach(function (entry) {
      var value = copyFor(work, entry[0]);
      if (!value) return;
      var row = document.createElement('div'), term = document.createElement('dt'), definition = document.createElement('dd');
      term.textContent = entry[1]; definition.textContent = value;
      row.appendChild(term); row.appendChild(definition); details.appendChild(row);
    });
    document.getElementById('viewerOriginal').href = work.src;
    if (viewer.open) history.replaceState(null, '', '#project=' + encodeURIComponent(work.id));

    function cover() {
      if (work.poster) {
        var image = document.createElement("img");
        image.src = work.poster;
        image.alt = work.alt || card.querySelector(".card__title").textContent;
        box.replaceChildren(image);
      }
      notice.hidden = false;
    }
    if (work.type === "video") {
      var video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      if (work.poster) video.poster = work.poster;
      video.addEventListener("error", function () {
        if (box.contains(video)) {
          cover();
          document.getElementById('viewerRetry').hidden = false;
        }
      });
      video.src = work.src;
      box.appendChild(video);
    } else {
      var image = document.createElement("img");
      image.src = work.src;
      image.alt = work.alt || card.querySelector(".card__title").textContent;
      box.appendChild(image);
    }
  }

  function openWork(card) {
    if (!viewer || !viewer.showModal) return false;
    viewerTrigger = card;
    originalHash = location.hash.indexOf('#project=') === 0 ? '#work' : location.hash;
    showWork(visibleCards().indexOf(card));
    viewer.showModal();
    document.documentElement.classList.add("viewer-open");
    pausePreviews();
    if (currentWork) history.replaceState(null, '', '#project=' + encodeURIComponent(currentWork.id));
    return true;
  }

  if (viewer) {
    document.getElementById('viewerRetry').addEventListener('click', function () { showWork(viewerIndex); });
    document.getElementById('viewerShare').addEventListener('click', function () {
      if (!currentWork) return;
      var url = location.href.split('#')[0] + '#project=' + encodeURIComponent(currentWork.id);
      var status = document.getElementById('viewerShareStatus');
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function () {
        status.textContent = isChinese() ? '連結已複製' : 'Link copied';
      }).catch(function () { status.textContent = url; });
      else status.textContent = url;
    });
    document.getElementById("viewerClose").addEventListener("click", function () { viewer.close(); });
    document.getElementById("viewerPrev").addEventListener("click", function () { showWork(viewerIndex - 1); });
    document.getElementById("viewerNext").addEventListener("click", function () { showWork(viewerIndex + 1); });
    viewer.addEventListener("close", function () {
      if (viewer.open) return;
      var media = document.getElementById("viewerMedia");
      releaseMedia(media);
      document.documentElement.classList.remove("viewer-open");
      if (location.hash.indexOf('#project=') === 0) history.replaceState(null, '', location.pathname + location.search + (originalHash || '#work'));
      if (viewerTrigger && viewerTrigger.isConnected) viewerTrigger.focus({ preventScroll: true });
      if (videoIO) document.querySelectorAll("#" + GRID_ID + " video[src]").forEach(function (v) {
        videoIO.unobserve(v);
        videoIO.observe(v);
      });
    });
    viewer.addEventListener("click", function (event) {
      if (event.target !== viewer) return;
      var rect = viewer.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
    });
    viewer.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        viewer.close();
        return;
      }
      if (event.target.tagName === "VIDEO") return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        showWork(viewerIndex + (event.key === "ArrowLeft" ? -1 : 1));
      }
    });
  }

  function local() {
    return window.location.protocol === "file:";
  }

  function hasInline() {
    var i = window.PORTFOLIO_WORKS;
    return !!i && Object.prototype.toString.call(i.works) === "[object Array]";
  }

  function load() {
    if (local()) {
      if (hasInline()) return Promise.resolve(window.PORTFOLIO_WORKS);
      return Promise.reject(new Error("data/works.js never loaded"));
    }

    return fetch("data/works.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("works.json " + r.status);
        return r.json();
      })
      .catch(function (err) {
        if (hasInline()) return window.PORTFOLIO_WORKS;
        throw err;
      });
  }

  /* Shown only when there is no data at all. Opened from disk the usual cause
     is a missing/broken data/works.js, so say that instead of a bare "Failed
     to fetch". */
  function loadError(err) {
    if (local()) {
      return "Could not load works — data/works.js is missing or invalid. " +
        "Rebuild it with: python tools/build_works_js.py";
    }
    return "Could not load works (" + (err && err.message ? err.message : err) + ").";
  }

  function labelFor(id) {
    var cats = (state.data && state.data.categories) || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i].label;
    return id;
  }

  function makeObserver() {
    if (reduceMotion || !("IntersectionObserver" in window)) return null;
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealIO.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    }
    return revealIO;
  }

  function watchVideos(video) {
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    if (!videoIO) {
      videoIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var v = entry.target;
          if (entry.isIntersecting && v.hasAttribute("src") && !document.hidden && !(viewer && viewer.open) && !v.closest(".is-hidden") && !unavailable[v.getAttribute("src")]) {
            var p = v.play();
            if (p && p.catch) p.catch(function () {});
          } else if (!v.paused) {
            v.pause();
          }
        });
      }, { threshold: 0.25 });
    }
    videoIO.observe(video);
  }

  /* ---------- filters ---------- */
  function renderFilters() {
    var box = document.getElementById(FILTERS_ID);
    if (!box || !state.data) return;
    if (window.CCSI18n && window.CCSI18n.forget) window.CCSI18n.forget(box);
    box.innerHTML = "";

    var defs = [{ id: "all", label: "All" }].concat(state.data.categories || []);
    if (state.data.works.some(function (w) { return w.featured; })) defs.unshift({ id: 'selected', label: 'Selected' });
    defs.forEach(function (c) {
      var b = document.createElement("button");
      b.className = "filter" + (c.id === state.filter ? " is-active" : "");
      b.type = "button";
      b.setAttribute("data-filter", c.id);
      b.setAttribute("aria-pressed", String(c.id === state.filter));
      b.textContent = c.label;
      b.addEventListener("click", function () { applyFilter(c.id); });
      box.appendChild(b);
    });
  }

  function applyFilter(id) {
    state.filter = id;
    var box = document.getElementById(FILTERS_ID);
    Array.prototype.forEach.call(box.querySelectorAll(".filter"), function (b) {
      var on = b.getAttribute("data-filter") === id;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });

    var cards = document.querySelectorAll("#" + GRID_ID + " .card");
    var visibleIndex = 0;
    Array.prototype.forEach.call(cards, function (card) {
      var cats = (card.getAttribute("data-category") || "").split(" ");
      var work = state.data.works[Number(card.getAttribute('data-work-index'))];
      var show = id === "all" || (id === 'selected' ? work.featured : cats.indexOf(id) !== -1);
      if (show) {
        card.classList.remove("is-hidden");
        card.classList.add("is-visible");
        if (reduceMotion) return;
        card.classList.remove("animate-in");
        void card.offsetWidth;
        var delay = Math.min(visibleIndex * 45, 225);
        visibleIndex++;
        card.style.animationDelay = delay + "ms";
        card.classList.add("animate-in");
        setTimeout(function (c) {
          c.classList.remove("animate-in");
          c.style.animationDelay = "";
        }, 650 + delay, card);
      } else {
        card.classList.add("is-hidden");
        var video = card.querySelector("video");
        if (video) video.pause();
        card.classList.remove("animate-in");
        card.style.animationDelay = "";
      }
    });
    updateCount();
    document.dispatchEvent(new CustomEvent('works:layout'));
  }

  /* ---------- cards ---------- */
  function renderCards() {
    var grid = document.getElementById(GRID_ID);
    if (!grid || !state.data) return;

    // Drop the stale translation records before rebuilding.
    if (window.CCSI18n && window.CCSI18n.forget) window.CCSI18n.forget(grid);
    if (revealIO) revealIO.disconnect();
    if (videoIO) videoIO.disconnect();
    pausePreviews();
    grid.innerHTML = "";

    (state.data.works || []).forEach(function (w, i) {
      var a = document.createElement("a");
      a.className = "card reveal";
      a.setAttribute("data-work-index", String(i));
      a.setAttribute("data-category", w.category || "");
      a.href = w.link || "#contact";
      var preview = w.src && (!w.link || /^#/.test(w.link) || w.link === w.src || w.link === w.poster);
      if (preview) {
        a.href = w.src;
        a.setAttribute("aria-haspopup", "dialog");
        a.addEventListener("click", function (event) {
          if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && openWork(a)) event.preventDefault();
        });
      }
      if (/^https?:/i.test(a.href) || /\.(mp4|jpg|jpeg|png|gif|webp|pdf)$/i.test(a.href)) {
        a.target = "_blank";
        a.rel = "noopener";
      }

      var frame = document.createElement("div");
      frame.className = "card__media";
      if (w.width > 0 && w.height > 0) frame.style.setProperty('--ratio', w.width / w.height);
      function rememberRatio(width, height) {
        if (!(width > 0 && height > 0)) return;
        frame.style.setProperty('--ratio', width / height);
        w.width = width; w.height = height;
        document.dispatchEvent(new CustomEvent('works:ratio', { detail: { id: w.id, ratio: width / height } }));
        document.dispatchEvent(new CustomEvent('works:layout'));
      }
      var media;
      if (w.type === "video" && w.src) {
        media = document.createElement("video");
        media.className = "card__img";
        media.src = w.src;
        if (w.poster) media.poster = w.poster;
        media.muted = true;
        media.loop = true;
        media.playsInline = true;
        media.preload = w.width && w.height ? "none" : "metadata";
        media.addEventListener('loadedmetadata', function () { rememberRatio(media.videoWidth, media.videoHeight); });
        media.addEventListener("error", function () {
          unavailable[w.src] = true;
          media.removeAttribute("src");
          media.load();
        }, { once: true });
        watchVideos(media);
      } else {
        media = document.createElement("img");
        media.className = "card__img";
        media.src = w.src || "";
        media.alt = w.alt || w.title || "";
        media.setAttribute("loading", "lazy");
        media.setAttribute("decoding", "async");
        if (w.width && w.height) { media.width = w.width; media.height = w.height; }
        media.addEventListener('load', function () { rememberRatio(media.naturalWidth, media.naturalHeight); });
      }
      frame.appendChild(media);
      var open = document.createElement("span");
      open.className = "card__open";
      open.setAttribute("aria-hidden", "true");
      open.textContent = preview ? (w.type === "video" ? "▷" : "+") : "↗";
      frame.appendChild(open);
      a.appendChild(frame);

      var overlay = document.createElement("div");
      overlay.className = "card__overlay";
      var cat = document.createElement("span");
      cat.className = "card__cat";
      cat.textContent = labelFor(w.category);
      var title = document.createElement("h3");
      title.className = "card__title";
      title.textContent = w.title || "";
      var year = document.createElement("span");
      year.className = "card__year";
      year.textContent = w.year || "";
      overlay.appendChild(cat);
      overlay.appendChild(title);
      overlay.appendChild(year);
      a.appendChild(overlay);
      var summary = document.createElement('p');
      summary.className = 'card__summary';
      summary.textContent = descriptionFor(w);
      overlay.appendChild(summary);
      var number = document.createElement('span');
      number.className = 'card__number';
      number.textContent = String(i + 1).padStart(2, '0');
      frame.appendChild(number);

      a.style.setProperty("--i", String(i));
      grid.appendChild(a);
    });

    var io = makeObserver();
    Array.prototype.forEach.call(grid.children, function (card) {
      if (io) io.observe(card);
      else card.classList.add("is-visible");
    });
  }

  function renderAll() {
    renderFilters();
    renderCards();
    applyFilter(state.filter);
    // Fresh markup is English again — re-translate if the page is in Chinese.
    if (window.CCSI18n && window.CCSI18n.get() === "zh") {
      var grid = document.getElementById(GRID_ID);
      var box = document.getElementById(FILTERS_ID);
      if (box) window.CCSI18n.apply(box);
      if (grid) window.CCSI18n.apply(grid);
    }
    updateCount();
    document.dispatchEvent(new CustomEvent('works:render'));
  }

  /* Opening index.html by double-clicking gives you a snapshot of whatever was
     last pulled — publishing through the admin writes to GitHub, not to disk.
     Without this note, an unchanged local grid reads as "my delete didn't
     work". Shown once per browser, dismissible. */
  var LIVE_SITE = "https://resume-coral-iota.vercel.app";
  var HINT_KEY = "ccs-hide-local-hint";

  function localNotice() {
    if (!local()) return;
    var box = document.getElementById("localHint");
    if (!box) return;
    var dismissed = false;
    try { dismissed = localStorage.getItem(HINT_KEY) === "1"; } catch (e) {}
    if (dismissed) return;

    var text = document.getElementById("localHintText");
    if (text && !text.textContent) {
      text.appendChild(document.createTextNode("本地快照 · 后台发布的内容只会更新线上版本 "));
      var a = document.createElement("a");
      a.href = LIVE_SITE;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = LIVE_SITE.replace(/^https:\/\//, "");
      text.appendChild(a);
      text.appendChild(document.createTextNode(" · 要同步这份文件，双击 sync.bat"));
    }
    box.hidden = false;

    var close = document.getElementById("localHintClose");
    if (close) {
      close.addEventListener("click", function () {
        box.hidden = true;
        try { localStorage.setItem(HINT_KEY, "1"); } catch (e) {}
      });
    }
  }

  function start() {
    if (!document.getElementById(GRID_ID)) return;
    localNotice();
    load().then(function (data) {
      state.data = data;
      state.filter = data.works.some(function (work) { return work.featured; }) ? 'selected' : 'all';
      renderAll();
      openHash();
    }).catch(function (err) {
      var grid = document.getElementById(GRID_ID);
      if (!grid) return;
      var note = document.createElement("p");
      note.className = "section__note";
      note.textContent = loadError(err);
      grid.innerHTML = "";
      grid.appendChild(note);
    });

    document.addEventListener("i18n:change", function () {
      if (state.data) renderAll();
      if (viewer && viewer.open) showWork(viewerIndex);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) pausePreviews();
    });
    document.addEventListener('click', function (event) {
      var link = event.target.closest('[data-open-work]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (openById(link.getAttribute('data-open-work'))) { viewerTrigger = link; event.preventDefault(); }
    });
    window.addEventListener('hashchange', function () {
      if (location.hash.indexOf('#project=') === 0) openHash();
      else if (viewer && viewer.open) viewer.close();
    });
  }

  function openById(id) {
    var card = Array.prototype.find.call(document.querySelectorAll('#' + GRID_ID + ' .card'), function (node) {
      return state.data.works[Number(node.getAttribute('data-work-index'))].id === id;
    });
    if (!card) return false;
    if (card.classList.contains('is-hidden')) applyFilter('all');
    return openWork(card);
  }
  function openHash() {
    if (!state.data || location.hash.indexOf('#project=') !== 0) return;
    try { openById(decodeURIComponent(location.hash.slice(9))); } catch (e) {}
  }

  window.CCSWorks = { state: state, render: renderAll };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
