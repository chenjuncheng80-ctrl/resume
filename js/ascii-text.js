/* =========================================================
   ASCIIText — vanilla JS port of the React Bits component
   ---------------------------------------------------------
   Original (JavaScript + CSS variant) needs React + three.js.
   It renders the text onto a subdivided plane with a wavy
   vertex shader, draws that through a WebGL camera, then
   downsamples the framebuffer into a grid of ASCII glyphs and
   prints them into a <pre> whose gradient is clipped to the
   text and blended with `difference`.

   This port keeps the look and the props with zero dependencies.
   three.js is not replaced by a toy: the plane is flat, so its
   projection is exactly a homography, and the camera tilt is
   reproduced by projecting the plane's four corners and
   inverting that homography per glyph cell. The vertex-shader
   displacement is applied in plane-local space, including the
   z term, which is what gives the text its breathing scale.

   Differences from the original, on purpose:
   - `planeBaseHeight` is replaced by `fit`: the original sizes the
     plane to 8 world units inside a ~25 unit frustum, so the text
     occupies about a third of its container. A hero title wants to
     fill its box, so this port fits the text to the container.
   - There is no WebGL framebuffer, so no 1:1 pixel copy: the text
     is sampled straight out of the source texture. Coverage comes
     from the texture's alpha, which is what the original's blended
     rgb ended up tracking anyway.
   - The original's `hue()` rotates the container's hue-rotate
     filter from the mouse angle. It is a no-op on a monochrome
     gradient, so it is not ported.
   ========================================================= */

(function (global) {
  "use strict";

  var DEFAULTS = {
    text: "David!",
    // light -> heavy, same ramp as the original
    charset: " .'`^\",:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    invert: true,
    asciiFontSize: 8,
    asciiFontWeight: 500,
    textFontSize: 300,
    textWeight: 600,
    textScaleX: 1,          // horizontal squeeze of the source text. A mono
                            // advance is 0.6em, so a 13-character line has an
                            // aspect near 10:1 and its cap height is capped at
                            // width/10. Squeezing the source (the reference
                            // title is condensed type anyway) buys height.
    textColor: "#fdf9f3",
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    enableWaves: true,
    waveAmount: 1,
    fit: 1,                 // fraction of the container box the text fills
    tilt: 0.5,              // peak rotation in radians (original mapped to +-0.5)
    tiltEase: 0.05,         // original's 0.05 lerp per frame
    mouseSensitivity: 1,
    maxCells: 24000,        // guard: coarsen the grid instead of dying
    levelLow: 0,            // coverage below this becomes blank
    levelHigh: 1,           // coverage above this becomes the heaviest glyph.
                            // 0/1 = the original's straight mapping. Narrowing
                            // the band (e.g. 0.28/0.72) makes the strokes run
                            // as solid heavy glyphs and reserves the mid-ramp
                            // for the antialiased edges, which is what keeps a
                            // long title legible instead of speckled.
    fps: 0                  // 0 = every frame
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function map(n, s1, e1, s2, e2) { return ((n - s1) / (e1 - s1)) * (e2 - s2) + s2; }

  function parseColor(str) {
    var m = String(str || "").match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return [253, 249, 243];
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  /* 3x3 row-major inverse. */
  function invert3(m) {
    var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    var det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (!det) return null;
    var r = 1 / det;
    return [
      (e * i - f * h) * r, -(b * i - c * h) * r, (b * f - c * e) * r,
      -(d * i - f * g) * r, (a * i - c * g) * r, -(a * f - c * d) * r,
      (d * h - e * g) * r, -(a * h - b * g) * r, (a * e - b * d) * r
    ];
  }

  /* Homography mapping the unit square (0,0)(1,0)(1,1)(0,1) onto a quad. */
  function quadToUnit(p) {
    var dx1 = p[1].x - p[2].x, dx2 = p[3].x - p[2].x, dx3 = p[0].x - p[1].x + p[2].x - p[3].x;
    var dy1 = p[1].y - p[2].y, dy2 = p[3].y - p[2].y, dy3 = p[0].y - p[1].y + p[2].y - p[3].y;
    if (dx3 === 0 && dy3 === 0) {
      return [p[1].x - p[0].x, p[3].x - p[0].x, p[0].x,
              p[1].y - p[0].y, p[3].y - p[0].y, p[0].y,
              0, 0, 1];
    }
    var den = dx1 * dy2 - dx2 * dy1;
    if (!den) return null;
    var h6 = (dx3 * dy2 - dx2 * dy3) / den;
    var h7 = (dx1 * dy3 - dx3 * dy1) / den;
    return [
      p[1].x - p[0].x + h6 * p[1].x, p[3].x - p[0].x + h7 * p[3].x, p[0].x,
      p[1].y - p[0].y + h6 * p[1].y, p[3].y - p[0].y + h7 * p[3].y, p[0].y,
      h6, h7, 1
    ];
  }

  function ASCIIText(container, options) {
    if (!container) throw new Error("ASCIIText: container required");
    this.el = container;

    var o = {};
    var k;
    for (k in DEFAULTS) if (DEFAULTS.hasOwnProperty(k)) o[k] = DEFAULTS[k];
    // data-* on the container (or its parent) win, then explicit options
    for (k in DEFAULTS) {
      if (!DEFAULTS.hasOwnProperty(k)) continue;
      var attr = container.getAttribute("data-" + k.replace(/([A-Z])/g, "-$1").toLowerCase());
      if (attr !== null && attr !== "") o[k] = coerce(attr, DEFAULTS[k]);
    }
    if (options) for (k in options) if (options.hasOwnProperty(k)) o[k] = options[k];
    this.o = o;

    this.reduceMotion = !!(global.matchMedia &&
      global.matchMedia("(prefers-reduced-motion: reduce)").matches);

    this.charset = String(o.charset);
    this.textColor = parseColor(o.textColor);
    this.lum = (0.3 * this.textColor[0] + 0.6 * this.textColor[1] + 0.1 * this.textColor[2]) / 255;

    this.rotX = 0;
    this.rotY = 0;
    this.mouse = { x: 0, y: 0 };
    this.time = 0;
    this.raf = 0;
    this.running = false;
    this.visible = true;
    this.lastPaint = 0;
    this.cells = 0;

    // The texture measures with whatever font is available, so it is built
    // here and rebuilt once the real font arrives (see refreshTexture).
    this._buildTexture();
    this._buildPre();
    this._bind();
  }

  function coerce(raw, sample) {
    if (typeof sample === "number") { var n = parseFloat(raw); return isNaN(n) ? sample : n; }
    if (typeof sample === "boolean") return raw === "true" || raw === "1";
    return raw;
  }

  ASCIIText.prototype._buildPre = function () {
    var pre = document.createElement("pre");
    pre.className = "ascii-text";
    pre.setAttribute("aria-hidden", "true");
    pre.style.margin = "0";
    pre.style.padding = "0";
    pre.style.lineHeight = "1em";
    pre.style.whiteSpace = "pre";
    pre.style.overflow = "hidden";
    pre.style.position = "absolute";
    pre.style.left = "0";
    pre.style.top = "0";
    pre.style.userSelect = "none";
    pre.style.fontFamily = this.o.fontFamily;
    pre.style.fontWeight = String(this.o.asciiFontWeight);
    pre.style.fontSize = this.o.asciiFontSize + "px";
    pre.style.mixBlendMode = "difference";
    this.el.appendChild(pre);
    this.pre = pre;
  };

  /* Draw the source text once at textFontSize; the ASCII grid samples this. */
  ASCIIText.prototype._buildTexture = function () {
    var o = this.o;
    var c = document.createElement("canvas");
    var ctx = c.getContext("2d");
    var font = o.textWeight + " " + o.textFontSize + "px " + o.fontFamily;
    ctx.font = font;

    var scaleX = clamp(o.textScaleX, 0.4, 2);
    var m = ctx.measureText(this.o.text);
    var w = Math.ceil(m.width * scaleX) + 20;
    var asc = m.actualBoundingBoxAscent || o.textFontSize * 0.75;
    var desc = m.actualBoundingBoxDescent || o.textFontSize * 0.25;
    var h = Math.ceil(asc + desc) + 20;

    c.width = w; c.height = h;
    ctx = c.getContext("2d");
    ctx.font = font;
    // squeeze in the drawing transform, so the ASCII grid sees condensed
    // letterforms instead of a uniformly narrower box
    if (scaleX !== 1) ctx.setTransform(scaleX, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgb(" + this.textColor.join(",") + ")";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(this.o.text, 10 / scaleX, 10 + asc);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    this.tex = c;
    this.texW = w;
    this.texH = h;
    this.texAspect = w / h;
    // read the pixels once: per-cell sampling then costs an array index
    this.texData = ctx.getImageData(0, 0, w, h).data;
  };

  ASCIIText.prototype.resize = function () {
    var o = this.o;
    var r = this.el.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width));
    var h = Math.max(1, Math.round(r.height));
    if (w <= 1 || h <= 1) return false;
    this.W = w;
    this.H = h;

    // glyph grid, exactly the original's measurement
    var probe = document.createElement("canvas").getContext("2d");
    probe.font = o.asciiFontWeight + " " + o.asciiFontSize + "px " + o.fontFamily;
    var adv = probe.measureText("A").width || o.asciiFontSize * 0.6;
    this.charW = adv;

    var fs = o.asciiFontSize;
    var cols = Math.floor(w / adv);
    var rows = Math.floor(h / fs);
    // guard: coarsen rather than build a 60k cell string every frame
    while (cols * rows > o.maxCells && fs < 40) {
      fs += 1;
      cols = Math.floor(w / adv * (o.asciiFontSize / fs));
      rows = Math.floor(h / fs);
    }
    this.fontSize = fs;
    this.cols = Math.max(1, cols);
    this.rows = Math.max(1, rows);
    this.cellW = w / this.cols;
    this.cellH = h / this.rows;
    this.cells = this.cols * this.rows;
    this.pre.style.fontSize = fs + "px";
    this.pre.style.lineHeight = this.cellH + "px";

    // camera: fov 45 at z = 30, so the frustum is this tall in world units
    this.frustumH = 2 * Math.tan((45 * Math.PI / 180) / 2) * 30;
    this.fovScale = (h / 2) / Math.tan((45 * Math.PI / 180) / 2);

    // Fit the text into the box (contain), then express the plane in WORLD
    // units. The camera projects at `pxPerUnit` pixels per world unit at
    // z=0, so a plane sized in pixels would be ~7.5x too large and the grid
    // would sample a magnified sliver out of the middle of the texture.
    var boxW = this.W * o.fit, boxH = this.H * o.fit;
    var pw = boxW, ph = pw / this.texAspect;
    if (ph > boxH) { ph = boxH; pw = ph * this.texAspect; }
    var pxPerUnit = this.fovScale / 30;
    this.planeW = pw / pxPerUnit;
    this.planeH = ph / pxPerUnit;
    this.textPxW = pw;
    this.textPxH = ph;

    // The original resets the pointer to the centre in setSize(), so an
    // untilted plane is the resting state. Without it the initial mouse of
    // (0,0) maps to the full +-0.5 rad tilt and the text renders sheared.
    // Only the first resize recentres, so a later window resize does not
    // snap the tilt away from where the user's pointer is.
    if (!this._mouseInit) {
      this.mouse.x = w / 2;
      this.mouse.y = h / 2;
      this._mouseInit = true;
    }

    return true;
  };

  ASCIIText.prototype._project = function (x, y, z) {
    // camera at +z looking at the origin
    var depth = 30 - z;
    if (depth < 1) depth = 1;
    var s = this.fovScale / depth;
    return { x: this.W / 2 + x * s, y: this.H / 2 - y * s };
  };

  /* Per-frame: project the plane, invert the homography, sample, print. */
  ASCIIText.prototype.render = function () {
    if (!(this.W > 0 && this.texAspect > 0)) return;

    var o = this.o;
    var t = o.enableWaves ? (this.time * 5) : 0;
    var wave = o.enableWaves ? o.waveAmount : 0;
    var hw = this.planeW / 2, hh = this.planeH / 2;
    var cx = Math.cos(this.rotX), sx = Math.sin(this.rotX);
    var cy = Math.cos(this.rotY), sy = Math.sin(this.rotY);

    // Rotate (about Y then X) and project the four corners in UV order
    // (0,0) (1,0) (1,1) (0,1). Texture v grows downward while plane-local y
    // grows upward, so (0,0) is local (-hw, +hh).
    var uvCorners = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]];
    var quad = [];
    for (var i = 0; i < 4; i++) {
      var lx = uvCorners[i][0], ly = uvCorners[i][1];
      var x1 = lx * cy, z1 = -lx * sy, y1 = ly;
      var y2 = y1 * cx - z1 * sx, z2 = y1 * sx + z1 * cx;
      quad.push(this._project(x1, y2, z2));
    }
    var H = quadToUnit(quad);
    if (!H) return;
    var Hi = invert3(H);
    if (!Hi) return;

    var pal = this.charset;
    var palMax = pal.length - 1;
    var invert = !!o.invert;
    var tex = this.texData, tw = this.texW, th = this.texH, thm1 = th - 1, twm1 = tw - 1;
    var lum = this.lum;
    var out = "";
    var cs = this.cellW * 0.5, chh = this.cellH * 0.5;
    var lo = clamp(o.levelLow, 0, 0.95), hi = Math.max(lo + 0.05, clamp(o.levelHigh, 0.05, 1));
    // One cell's footprint in texture UV: a 3x3 supersample over this is what
    // turns the antialiased glyph edges into solid strokes instead of the
    // speckle you get from sampling a single point per cell.
    var du = this.textPxW ? this.cellW / this.textPxW : 1 / this.cols;
    var dv = this.textPxH ? this.cellH / this.textPxH : 1 / this.rows;

    for (var row = 0; row < this.rows; row++) {
      var py = row * this.cellH + chh;
      for (var col = 0; col < this.cols; col++) {
        var px = col * this.cellW + cs;

        // screen -> plane UV through the inverse homography
        var den = Hi[6] * px + Hi[7] * py + Hi[8];
        if (!den) { out += " "; continue; }
        var u = (Hi[0] * px + Hi[1] * py + Hi[2]) / den;
        var v = (Hi[3] * px + Hi[4] * py + Hi[5]) / den;
        if (u < 0 || u > 1 || v < 0 || v > 1) { out += " "; continue; }

        // UV -> plane-local, then the vertex-shader displacement
        var lx2 = (u - 0.5) * this.planeW;
        var ly2 = (0.5 - v) * this.planeH;   // v grows downward, local y upward
        if (wave) {
          var k = this.planeH / 8;          // original amplitudes are for an 8-unit plane
          var wx = Math.sin(t + ly2) * 0.5 * wave * k;
          var wy = Math.cos(t) * 0.15 * wave * k;
          var wz = Math.sin(t + lx2) * 1.0 * wave * k;
          var persp = 30 / (30 - wz);
          lx2 = (lx2 + wx) * persp;
          ly2 = (ly2 + wy) * persp;
        }

        // back to texture UV (texture y grows downward)
        var tu = lx2 / this.planeW + 0.5;
        var tv = 0.5 - ly2 / this.planeH;
        if (tu < 0 || tu > 1 || tv < 0 || tv > 1) { out += " "; continue; }

        var sum = 0;
        var oy, ox, vy, vx, iy, ix;
        // offsets are half the footprint: +-du spans twice the cell and
        // over-blurs the letterforms into mush
        var hdu = du * 0.5, hdv = dv * 0.5;
        for (oy = -1; oy <= 1; oy++) {
          vy = tv + oy * hdv;
          if (vy < 0 || vy > 1) continue;
          iy = (vy * thm1) | 0;
          var rowOff = iy * tw;
          for (ox = -1; ox <= 1; ox++) {
            vx = tu + ox * hdu;
            if (vx < 0 || vx > 1) continue;
            ix = (vx * twm1) | 0;
            sum += tex[(rowOff + ix) * 4 + 3];
          }
        }
        if (!sum) { out += " "; continue; }
        var alpha = (sum / 9) * (1 / 255);

        var val = alpha * lum;              // coverage, the original's `gray`
        if (lo > 0 || hi < 1) {
          if (val <= lo) { out += " "; continue; }
          val = (val - lo) / (hi - lo);
          if (val > 1) val = 1;
        }
        if (val <= 0.001) { out += " "; continue; }
        var idx = ((1 - val) * palMax) | 0;
        if (invert) idx = palMax - idx;
        out += pal.charAt(idx < 0 ? 0 : (idx > palMax ? palMax : idx));
      }
      if (row < this.rows - 1) out += "\n";
    }

    this.pre.textContent = out;
  };

  ASCIIText.prototype._frame = function (now) {
    var self = this;
    this.raf = 0;
    if (!this.visible) { this.running = false; return; }

    var o = this.o;
    if (o.fps > 0 && now - this.lastPaint < 1000 / o.fps) {
      this.raf = global.requestAnimationFrame(function (t) { self._frame(t); });
      this.running = true;
      return;
    }
    var dt = this.lastPaint ? Math.min(0.05, (now - this.lastPaint) / 1000) : 0.016;
    this.lastPaint = now;

    if (!this.reduceMotion) {
      this.time += dt;

      // mouse -> target rotation, same mapping and easing as the original
      var tx2 = map(this.mouse.y, 0, this.H, 0.5, -0.5) * (this.o.tilt / 0.5) * this.o.mouseSensitivity;
      var ty2 = map(this.mouse.x, 0, this.W, -0.5, 0.5) * (this.o.tilt / 0.5) * this.o.mouseSensitivity;
      this.rotX += (tx2 - this.rotX) * o.tiltEase;
      this.rotY += (ty2 - this.rotY) * o.tiltEase;
    }

    if (this.reduceMotion) {
      // decorative animation: draw one static frame and stop the loop rather
      // than re-deriving an identical grid 160 times a second
      this.render();
      this.running = false;
      this.raf = 0;
      return;
    }

    this.render();
    this.raf = global.requestAnimationFrame(function (t) { self._frame(t); });
    this.running = true;
  };

  ASCIIText.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this;
    this.raf = global.requestAnimationFrame(function (t) { self._frame(t); });
  };

  ASCIIText.prototype.stop = function () {
    if (this.raf) global.cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.running = false;
  };

  ASCIIText.prototype._bind = function () {
    var self = this;
    this._onMove = function (e) {
      var r = self.el.getBoundingClientRect();
      self.mouse.x = e.clientX - r.left;
      self.mouse.y = e.clientY - r.top;
    };
    this._onResize = function () {
      if (self.resize()) { self.render(); }
    };
    global.addEventListener("mousemove", this._onMove);
    global.addEventListener("touchmove", this._onMove, { passive: true });
    global.addEventListener("resize", this._onResize);
  };

  ASCIIText.prototype.destroy = function () {
    this.stop();
    this.visible = false;
    global.removeEventListener("mousemove", this._onMove);
    global.removeEventListener("touchmove", this._onMove);
    global.removeEventListener("resize", this._onResize);
    if (this.pre && this.pre.parentNode) this.pre.parentNode.removeChild(this.pre);
  };

  ASCIIText.prototype.debug = function () {
    return {
      cols: this.cols, rows: this.rows, cells: this.cells,
      charW: +this.charW.toFixed(2), cellH: +this.cellH.toFixed(2), fontSize: this.fontSize,
      texture: this.texW + "x" + this.texH, aspect: +this.texAspect.toFixed(2),
      plane: Math.round(this.planeW) + "x" + Math.round(this.planeH),
      rotX: +this.rotX.toFixed(3), rotY: +this.rotY.toFixed(3),
      running: this.running
    };
  };

  ASCIIText.init = function (selectorOrEl, options) {
    var el = typeof selectorOrEl === "string"
      ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return null;
    if (el.__asciiText) return el.__asciiText;
    var inst = new ASCIIText(el, options);
    el.__asciiText = inst;
    if (inst.resize()) inst.render();
    return inst;
  };

  ASCIIText.autoInit = function (options) {
    var nodes = document.querySelectorAll("[data-ascii-text]");
    var out = [];
    for (var i = 0; i < nodes.length; i++) out.push(ASCIIText.init(nodes[i], options));
    return out;
  };

  /* Rebuild the source texture after the web font lands: measuring before it
     arrives sizes the plane from the fallback metrics, so the title would sit
     at the wrong scale until the next resize. */
  ASCIIText.prototype.refreshTexture = function () {
    this._buildTexture();
    if (this.resize()) this.render();
  };

  function boot() {
    var nodes = document.querySelectorAll("[data-ascii-text]");
    if (!nodes.length || !document.fonts) return;
    var loads = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      // Load BOTH faces: the glyph grid is measured and rendered at
      // asciiFontWeight, so measuring before that face lands yields the
      // fallback advance (4.4px instead of 4.8px) and the grid comes out
      // wider than its container.
      var fam = el.getAttribute("data-font-family") || DEFAULTS.fontFamily;
      var w = el.getAttribute("data-text-weight") || DEFAULTS.textWeight;
      var s = el.getAttribute("data-text-font-size") || DEFAULTS.textFontSize;
      var aw = el.getAttribute("data-ascii-font-weight") || DEFAULTS.asciiFontWeight;
      var as = el.getAttribute("data-ascii-font-size") || DEFAULTS.asciiFontSize;
      loads.push(document.fonts.load(w + " " + s + "px " + fam).catch(function () {}));
      loads.push(document.fonts.load(aw + " " + as + "px " + fam).catch(function () {}));
    }
    Promise.all(loads).then(function () {
      return document.fonts.ready;
    }).catch(function () {}).then(function () {
      var list = ASCIIText.autoInit();
      for (var j = 0; j < list.length; j++) {
        var inst = list[j];
        if (!inst) continue;
        inst.refreshTexture();
        inst.start();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  global.ASCIIText = ASCIIText;
})(typeof window !== "undefined" ? window : this);
