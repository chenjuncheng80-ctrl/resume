/* =========================================================
   Built-in EN ⇄ 中文 switcher
   ---------------------------------------------------------
   No build step, no data-attributes needed on existing copy:
   TEXT is keyed by the English sentence exactly as it reads
   in the markup (runs of whitespace collapsed to one space).
   apply() walks the DOM depth-first; the first element whose
   text matches a key is swapped wholesale for its Chinese
   counterpart (markup included) and is not descended into.
   Switching back restores the English captured on first hit,
   so the markup can never drift.
   ========================================================= */
(function () {
  "use strict";

  var STORAGE = "ccs-lang";

  /* ---------- copy: matched by English text ---------- */
  var TEXT = {
    "About": "關於",
    "Contact": "聯絡",
    "Photography": "攝影",
    "Video Editing": "影片剪輯",
    "All": "全部",
    "Selected": "精選",
    "VFX": "視覺特效",
    "Motion Graphic": "動態圖形",
    "Retouching": "修圖",
    "The Rhythm of Life in the Alley": "巷弄裡的生活節奏",
    "Warm Moments on a Park Bench": "公園長椅上的溫暖時刻",
    "A 7-Eleven on a Street Corner": "街角的 7-Eleven",
    "Live Stream Backstage": "直播後台",
    "Editing & Motion Design": "剪輯與動態設計",
    "Edit Showreel": "剪輯作品集錦",
    "Visual Effects & Compositing": "視覺特效與合成",
    "Effects Showreel": "特效作品集錦",
    "Landscape Retouch": "風景修圖",
    "Generative Imagery": "生成式影像",
    "Motion Showreel": "動態作品集錦",
    "Logo Animation": "商標動畫"
  };

  /* ---------- copy: reached by key ----------
     Used where the English sentence is split by a dynamic node
     (the footer year) and so cannot be matched as plain text. */
  var KEYS = {
    "scene.identity": "陳俊丞 · 香港",
    "scene.statement": "數碼媒體學生。<br>香港。",
    "scene.practice": "攝影 · 動態設計 · 數碼媒體",
    "scene.enter": "捲動，進入我的世界",
    "exhibit.heading": "影像的探索。",
    "exhibit.identity": "陳俊丞 / Jax<br>香港 · 數碼媒體學生",
    "exhibit.open": "查看作品",
    "exhibit.index": "全部作品",
    "digital.work": "作品",
    "digital.about": "關於",
    "digital.contact": "聯絡",
    "digital.menu": "選單",
    "digital.workTitle": "作品。",
    "digital.workIntro": "攝影、想像中的世界與動態影像。<br>點開作品，看看完整畫面與創作介紹。",
    "digital.aboutTitle": "影像背後。",
    "digital.bio": "我是 Jax，一名在香港修讀數碼媒體的學生。我喜歡探索，一張影像還能變成甚麼。",
    "digital.process": "屋頂的線條、街道、光線細微的變化。我從吸引目光的細節開始，再透過攝影、合成與動態設計繼續探索。",
    "digital.study": "現正修讀數碼媒體高級文憑（2025 年至今），此前於台山商會中學就讀（2019–2025）。",
    "digital.practice": "創作工具與語言",
    "digital.language": "普通話（母語）· 廣東話（流利）· 英語（日常會話）",
    "digital.experience": "螢幕以外",
    "digital.liveTitle": "直播製作 / HKDI",
    "digital.liveBody": "四天直播製作支援：協助時間提示、後台協調及直播後的器材整理。",
    "digital.schoolTitle": "校園媒體控制組",
    "digital.schoolBody": "於台山商會中學的校園活動中負責燈光、音響與影像投影。",
    "digital.serviceTitle": "餐飲服務 / 爭鮮",
    "digital.serviceBody": "處理日常收銀與顧客服務，在忙碌的團隊裡學習保持條理。",
    "digital.hello": "聊聊吧。",
    "chapter.exhibition": "展覽",
    "chapter.work": "作品",
    "chapter.about": "影像背後",
    "chapter.contact": "聯絡我",
    "digital.contactCopy": "關於作品、創作過程，<br>或者下一個想法。",
    "digital.location": "現居香港沙田。",
    "digital.footer": "攝影 / 動態設計 / 數碼媒體",
    "digital.manage": "管理作品",
    "hero.resume": "履歷 / CV",
    "viewer.project": "作品筆記",
    "viewer.original": "開啟原檔",
    "viewer.retry": "重新嘗試播放",
    "viewer.share": "複製作品連結",
    "skip": "跳至主要內容",
    "viewer.close": "關閉",
    "viewer.prev": "上一件",
    "viewer.next": "下一件",
    "viewer.unavailable": "影片未能載入。你可重新嘗試播放，或開啟原檔觀看。"
  };

  /* ---------- document head ---------- */
  var DOC = {
    title: {
      en: "Chan Chun Shing — Digital Media & Photography",
      zh: "陳俊丞 — 數碼媒體與攝影"
    },
    desc: {
      en: "Portfolio and resume of Chan Chun Shing (陳俊丞), Digital Media student at Hong Kong Design Institute and Hong Kong street photographer.",
      zh: "陳俊丞（Chan Chun Shing）的作品集與履歷：香港知專設計學院數碼媒體系學生、香港街頭攝影師。"
    }
  };

  /* ---------- aria-labels / other attributes ---------- */
  var ATTRS = [
    { sel: ".lang-switch", attr: "aria-label", en: "Language", zh: "語言" },
    { sel: ".nav__brand", attr: "aria-label", en: "Home", zh: "首頁" },
    { sel: "#navLinks", attr: "aria-label", en: "Primary", zh: "主選單" },
    { sel: ".nav__toggle", attr: "aria-label", en: "Toggle menu", zh: "切換選單" },
    { sel: "#workFilters", attr: "aria-label", en: "Portfolio categories", zh: "作品分類" }
  ];

  /* ---------- engine ---------- */
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CANVAS: 1, SVG: 1, VIDEO: 1, IMG: 1 };
  var records = [];   // { el, html, key } — English source of truth
  var current = "en";

  function norm(s) {
    return (s || "").replace(/\s+/g, " ").trim();
  }

  function recall(el) {
    for (var i = 0; i < records.length; i++) {
      if (records[i].el === el) return records[i];
    }
    return null;
  }

  function remember(el, key) {
    var rec = recall(el);
    if (!rec) {
      rec = { el: el, html: el.innerHTML, key: key };
      records.push(rec);
    }
    return rec;
  }

  function walk(el, lang) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var node = kids[i];
      if (SKIP_TAGS[node.tagName]) continue;
      if (node.classList && node.classList.contains("lang-switch")) continue;

      var attrKey = node.getAttribute("data-i18n");
      var zh = null;
      var key = attrKey;

      if (attrKey) {
        zh = KEYS[attrKey];
      } else {
        var rec = recall(node);
        key = rec ? rec.key : norm(node.textContent);
        if (!key) { walk(node, lang); continue; }
        zh = TEXT[key];
      }

      if (zh == null) { walk(node, lang); continue; }

      var stored = remember(node, key);
      node.innerHTML = lang === "zh" ? zh : stored.html;
    }
  }

  function applyHead(lang) {
    var title = document.getElementsByTagName("title")[0];
    if (title) title.textContent = lang === "zh" ? DOC.title.zh : DOC.title.en;
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", lang === "zh" ? DOC.desc.zh : DOC.desc.en);
  }

  function applyAttrs(lang) {
    ATTRS.forEach(function (item) {
      var el = document.querySelector(item.sel);
      if (el) el.setAttribute(item.attr, lang === "zh" ? item.zh : item.en);
    });
  }

  function syncButtons(lang) {
    var opts = document.querySelectorAll(".lang-switch__opt");
    Array.prototype.forEach.call(opts, function (b) {
      var on = b.getAttribute("data-lang") === lang;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function setLang(lang, persist) {
    current = lang === "zh" ? "zh" : "en";
    document.documentElement.lang = current === "zh" ? "zh-Hant" : "en";
    document.documentElement.setAttribute("data-lang", current);

    applyHead(current);
    applyAttrs(current);
    walk(document.body, current);
    syncButtons(current);

    // Anything that mirrors translated copy (the marquee clones) listens for this.
    try {
      document.dispatchEvent(new CustomEvent("i18n:change", { detail: { lang: current } }));
    } catch (e) { /* old browser */ }

    if (persist !== false) {
      try { localStorage.setItem(STORAGE, current); } catch (e) { /* private mode */ }
    }
  }

  /* js/works.js rebuilds the work grid after this switcher has already run,
     so it needs a way to translate (and to drop records for) fresh markup. */
  window.CCSI18n = {
    get: function () { return current; },
    apply: function (root) { walk(root || document.body, current); },
    forget: function (root) {
      if (!root) return;
      records = records.filter(function (r) { return !root.contains(r.el); });
    }
  };

  /* ---------- boot ---------- */
  function boot() {
    var saved = "en";
    try { saved = localStorage.getItem(STORAGE) || "en"; } catch (e) { /* private mode */ }

    // Run once on boot either way: it also seeds the buttons and aria-labels.
    setLang(saved === "zh" ? "zh" : "en", false);

    var sw = document.querySelector(".lang-switch");
    if (sw) {
      sw.addEventListener("click", function (e) {
        var btn = e.target.closest ? e.target.closest(".lang-switch__opt") : null;
        if (!btn) return;
        var lang = btn.getAttribute("data-lang");
        if (lang === current) return;
        setLang(lang);
      });
    }

    /* Mobile menu opens a light full-screen panel: the switch has to invert
       with it, otherwise it disappears into the background. */
    var links = document.getElementById("navLinks");
    if (sw && links && window.MutationObserver) {
      var sync = function () {
        sw.classList.toggle("is-on-light", links.classList.contains("is-open"));
      };
      new MutationObserver(sync).observe(links, { attributes: true, attributeFilter: ["class"] });
      sync();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
