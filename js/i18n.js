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
    /* nav + hero */
    "Digital Resume": "數碼履歷",
    "About": "關於",
    "Experience": "經驗",
    "Skills": "技能",
    "Portfolio": "作品集",
    "Contact": "聯絡",
    "HI ! I am": "你好！我是",
    "View Portfolio": "查看作品集",
    "Download Resume": "下載履歷",
    "Education": "教育",
    "HKDI · Digital Media": "HKDI · 數碼媒體",

    /* marquee + skills tags + portfolio categories */
    "Photography": "攝影",
    "Street Documentary": "街頭紀實",
    "Video Editing": "影片剪輯",
    "Motion Design": "動態設計",
    "Live Production": "現場製作",

    /* experience */
    "Mar 2026 · 4 days": "2026 年 3 月 · 4 天",
    "Hong Kong Design Institute": "香港知專設計學院",
    "Live Stream Backstage Helper": "直播後台助理",
    "Supported the production team during live sessions — scene coordination, timing cues, and real-time troubleshooting of minor technical issues.":
      "在直播期間支援製作團隊——場景協調、時間提示，以及即時排除小型技術問題。",
    "Moderated live chat and relayed key audience questions to the host.":
      "管理直播聊天室，並把觀眾的重要提問轉達給主持人。",
    "Assisted with post-stream wrap-up: equipment dismantling, data logging, and studio cleanup.":
      "協助直播後的收尾工作：拆除器材、記錄資料、清理廠房。",
    "Cashier & Service Crew": "收銀及服務員",
    "Handled daily transactions accurately and assisted customers at the counter.":
      "準確處理日常交易，並在櫃檯協助顧客。",
    "Delivered quality front-of-house service — order taking and dining-area management.":
      "提供優質的樓面服務——落單與用餐區管理。",
    "Kept a clean, organised workspace to support smooth daily operations.":
      "保持工作環境整潔有序，讓日常運作順暢。",
    "School Media Control Crew": "校園媒體控制組",
    "Ran the stage backstage for school events — operating lighting, sound, and video projection.":
      "負責校園活動的後台運作——操作燈光、音響與影像投影。",
    "Provided real-time audio-visual support during performances, handling cues and transitions.":
      "在演出期間提供即時視聽支援，處理提示與轉場。",
    "Set up, tested, and packed down AV equipment before and after each event.":
      "每次活動前後負責架設、測試與收拾視聽器材。",

    /* education */
    "2025 – Present": "2025 – 至今",
    "Higher Diploma in Digital Media": "數碼媒體高級文憑",
    "Hong Kong Design Institute (HKDI)": "香港知專設計學院（HKDI）",
    "Secondary School": "中學",

    /* skills */
    "Skills & Languages": "技能與語言",
    "Tools": "工具",
    "Adobe Suite — Photoshop, Premiere Pro, After Effects":
      "Adobe 系列 — Photoshop、Premiere Pro、After Effects",
    "Microsoft Office — Word, Excel, PowerPoint":
      "Microsoft Office — Word、Excel、PowerPoint",
    "Languages": "語言",
    "Mandarin": "普通話",
    "Native": "母語",
    "Cantonese": "廣東話",
    "Fluent": "流利",
    "English": "英文",
    "Conversational": "日常會話",
    "Interests": "興趣",
    "Gaming": "遊戲",
    "Film": "電影",

    /* portfolio */
    "Chan Chun Shing": "陳俊丞",
    "Desert Whale": "沙漠鯨魚",
    "Image compositing · Photoshop": "影像合成 · Photoshop",
    "A whale breaches through sand in a surreal composite. The plume crosses the whale’s outline and meets the ground, tying the animal to the landscape.": "一頭鯨魚破沙而出。沙塵遮住部分鯨身，往下連到地面，讓鯨魚和沙漠看起來在同一個空間。",
    "View full image": "查看完整圖片",
    "Motion design · After Effects": "動態設計 · After Effects",
    "Eco": "Eco 環保短片",
    "A short animation about water pollution. The film moves from factory outfalls to a lone fish, then ends at the water’s edge with a call to protect it.": "一段關於水污染的動畫短片。畫面由工廠排污轉向水中的一尾魚，最後以站在水邊的人物呼籲保護水資源。",
    "Open video file": "開啟影片檔",
    "Frames from the finished film": "成片畫面",
    "Photography · 2024": "攝影 · 2024",
    "Rooftops & Moon": "屋簷與月亮",
    "Two photographs pair the moon with very different rooflines. A symmetrical tiled ridge anchors the first frame. In the second, a diagonal roof cuts across the sky. Both rooflines extend beyond their white borders.": "兩張相片以不同的屋簷線條襯托月亮。一張用對稱的瓦屋脊穩住畫面，另一張讓斜屋簷劃過天空。兩張都讓屋簷延伸到白框以外。",
    "All": "全部",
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
    "Logo Animation": "商標動畫",

    /* contact */
    "Get in touch": "聯絡我",
    "Have a project, a shoot, or a role in mind?": "有項目、拍攝或職位想談談？",
    "Email": "電郵",
    "Phone": "電話",
    "Location": "地點",
    "Sha Tin, New Territories, Hong Kong": "香港 新界 沙田",

    /* footer */
    "Designed in black & white — like the city I photograph.":
      "以黑白設計——就像我拍攝的這座城市。"
  };

  /* ---------- copy: reached by key ----------
     Used where the English sentence is split by a dynamic node
     (the footer year) and so cannot be matched as plain text. */
  var KEYS = {
    "skip": "跳至主要內容",
    "hero.caption": "<span>陳俊丞</span><span>數碼媒體與攝影</span><span>香港</span>",
    "hero.explore": "向下探索",
    "hero.greeting": "你好，我是",
    "hero.contents": "查看目錄",
    "contents.title": "目錄",
    "contents.about": "關於我",
    "about.bio.first": "我是 Jax，在香港知專設計學院修讀數碼媒體。拍攝香港街頭時，我喜歡留意那些平常會走過的細節，例如瓦屋頂上的月亮，或是巷尾的一束光。",
    "about.bio.second": "這份好奇心也延伸到我的畢業專題<strong>《九龍皇帝》</strong>。我主導設計了虛擬街角，讓觀眾拿起毛筆，親手臨摹曾灶財的字跡。我把落筆設計成筆尖觸板就留墨，抬筆就收筆，像在紙上寫字一樣。",
    "about.bio.recognition": "我憑<em>《嫲嫲的微笑》</em>獲得 Independent International Shorts 的<strong>最佳學生電影獎</strong>。",
    "about.viewFyp": "看我的畢業專題",
    "about.viewPhotos": "看我的攝影作品",
    "about.englishName": "Chan Chun Shing",
    "about.education": "學經歷",
    "about.march": "2026 年 3 月",
    "about.recognition": "獎項與入選",
    "about.grandma": "《嫲嫲的微笑》",
    "about.realeAward": "獲獎證書",
    "about.liftOffSelection": "正式入選",
    "about.macauFinalist": "學生組入圍",
    "about.macauFestival": "第 13 屆澳門國際微電影節 · 2023",
    "about.shatinAward": "青年組優異獎",
    "about.shatinCompetition": "「暢談沙田歷史足跡」短片拍攝比賽",
    "about.designAward": "新銳組入圍獎",
    "about.designCompetition": "第二屆深港澳青少年創意設計大賽",
    "about.itAward": "銅章級",
    "about.itProgramme": "青年資訊科技大使獎勵計劃",
    "about.software": "軟件技能",
    "about.motion": "影音與動態",
    "about.image": "影像編修",
    "about.interactive": "互動原型",
    "fyp.title": "九龍皇帝",
    "fyp.medium": "畢業專題 · 製作中",
    "fyp.concept": "VR 街角場景概念圖 · AI 輔助視覺化",
    "fyp.story": "以曾灶財的街頭書法為題，在 Unity VR 探索香港街角，再透過專題網站認識墨跡原本出現的地方。",
    "fyp.vr": "VR 區域",
    "fyp.explore": "<strong>街角探索</strong> · 走進街區，探索樓宇外圍和橋底。",
    "fyp.trace": "<strong>臨摹區</strong> · 筆尖觸板落墨，抬筆停墨。",
    "fyp.sticker": "<strong>貼字區</strong> · 在牆面或電箱上排列字樣。",
    "fyp.exhibit": "<strong>城市記憶展</strong> · 透過檔案認識街頭墨跡（規劃中）。",
    "fyp.webLabel": "專題網站",
    "fyp.demo": "Unity 原型示範 · 約 1 分鐘。看看筆尖如何觸板落墨、抬筆停墨。",
    "fyp.webIntro": "《九龍墨跡》可以在地圖上查找作品位置、瀏覽檔案照片、試玩拼字工作台，還能查看大會堂電箱的 3D 模型。",
    "fyp.website": "瀏覽畢業專題網站",
    "fyp.roleLabel": "專題主導 · 個人貢獻逾八成半",
    "fyp.role": "我主導專題從概念到原型，規劃觀眾如何走進 VR 街區、接觸曾灶財的字跡。在臨摹區，我選定練習字，並設計筆尖觸板起筆、抬筆收筆的互動。",
    "fyp.street": "查看街景模型習作",
    "about.background": "經驗、學歷與技能",
    "work.selected": "精選作品",
    "work.archive": "作品庫",
    "work.intro": "街頭觀察、動態影像，以及數碼媒體的創作實驗。",
    "contact.intro": "想聊聊攝影、影片或數碼媒體項目？歡迎傳送訊息，與我交流。",
    "contact.cta": "聊聊你的想法",
    "viewer.close": "關閉",
    "viewer.prev": "上一件",
    "viewer.next": "下一件",
    "viewer.unavailable": "這段影片暫時無法播放，你仍可查看封面圖片。",
    "footer.rights": "Chan Chun Shing（陳俊丞）。版權所有。"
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
    { sel: ".nav__brand", attr: "aria-label", en: "Back to top", zh: "返回頁首" },
    { sel: "#navLinks", attr: "aria-label", en: "Primary", zh: "主選單" },
    { sel: ".nav__toggle", attr: "aria-label", en: "Toggle menu", zh: "切換選單" },
    { sel: ".filters", attr: "aria-label", en: "Portfolio categories", zh: "作品分類" },
    {"sel":"#desert-whale img","attr":"alt","en":"The desert composite, with a whale surrounded by a rising plume of sand","zh":"沙漠合成影像，鯨魚被升起的沙塵包圍"},
    {"sel":"#eco-film img[src$=\"eco-24.webp\"]","attr":"alt","en":"00:24. Factory outfalls release waste into the water.","zh":"00:24 工廠的排污口將廢水排入水道。"},
    {"sel":"#eco-film img[src$=\"eco-39.webp\"]","attr":"alt","en":"00:39. A lone fish floats above the seabed.","zh":"00:39 一尾魚獨自漂浮在海床上方。"},
    {"sel":"#eco-film img[src$=\"eco-55.webp\"]","attr":"alt","en":"00:55. A person stands at the water’s edge.","zh":"00:55 一個人站在水邊。"},
    {"sel":"#rooftops img[src$=\"photo-02.jpg\"]","attr":"alt","en":"View full photograph of a tiled roof and a small moon against a blue sky","zh":"查看完整照片，藍天中的月亮與對稱的瓦屋頂"},
    {"sel":"#rooftops img[src$=\"photo-03.jpg\"]","attr":"alt","en":"View full photograph of an angled rooftop and a yellow moon against a grey sky","zh":"查看完整照片，灰色天空中的黃月與斜屋簷"}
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

      if (node.matches("[data-animated-content], .animated-content")) { walk(node, lang); continue; }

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
    set: function (lang) { if ((lang === "en" || lang === "zh") && lang !== current) setLang(lang); },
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
