/* Measure against the untransformed heading and track the whole Hero. */
(function (global) {
  "use strict";

  var selector = "[data-tilt-3d]";

  function Tilt(el, hero) {
    this.el = el;
    this.hero = hero;
    this.pointer = null;
    this.rx = 0;
    this.ry = 0;
    this.tx = 0;
    this.ty = 0;
    this.raf = 0;

    this.onMove = (event) => {
      this.pointer = event.pointerType === "touch" ? null : event;
      this.aim();
    };
    this.onLeave = () => {
      this.pointer = null;
      this.aim();
    };
    this.onLayout = () => this.aim();

    hero.addEventListener("pointermove", this.onMove, { passive: true });
    hero.addEventListener("pointerleave", this.onLeave);
    global.addEventListener("blur", this.onLeave);
    global.addEventListener("resize", this.onLayout);
    global.addEventListener("scroll", this.onLayout, { passive: true });
  }

  Tilt.prototype.aim = function () {
    this.tx = 0;
    this.ty = 0;
    if (this.pointer) {
      var bounds = this.hero.getBoundingClientRect();
      var x = this.pointer.clientX;
      var y = this.pointer.clientY;

      if (x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
        var title = this.el.parentElement.getBoundingClientRect();
        var cx = title.left + title.width / 2;
        var cy = title.top + title.height / 2;
        var dx = x - cx;
        var dy = y - cy;
        var reachX = dx < 0 ? cx - bounds.left : bounds.right - cx;
        var reachY = dy < 0 ? cy - bounds.top : bounds.bottom - cy;
        this.tx = -20 * dy / Math.max(1, reachY);
        this.ty = 10 * dx / Math.max(1, reachX);
      }
    }
    if (!this.raf && (this.tx !== this.rx || this.ty !== this.ry)) this.wake();
  };

  Tilt.prototype.wake = function () {
    this.raf = global.requestAnimationFrame(() => this.tick());
  };

  Tilt.prototype.tick = function () {
    this.rx += (this.tx - this.rx) * .16;
    this.ry += (this.ty - this.ry) * .16;
    var settled = Math.abs(this.tx - this.rx) < .02 && Math.abs(this.ty - this.ry) < .02;
    if (settled) {
      this.rx = this.tx;
      this.ry = this.ty;
    }
    this.el.style.transform = this.rx || this.ry
      ? "perspective(1100px) rotateX(" + this.rx.toFixed(3) + "deg) rotateY(" + this.ry.toFixed(3) + "deg)"
      : "";

    if (settled) this.raf = 0;
    else this.wake();
  };

  Tilt.prototype.destroy = function () {
    global.cancelAnimationFrame(this.raf);
    this.hero.removeEventListener("pointermove", this.onMove);
    this.hero.removeEventListener("pointerleave", this.onLeave);
    global.removeEventListener("blur", this.onLeave);
    global.removeEventListener("resize", this.onLayout);
    global.removeEventListener("scroll", this.onLayout);
    this.el.style.transform = "";
    delete this.el.__heroTilt;
    HeroTilt.instances = HeroTilt.instances.filter((instance) => instance !== this);
  };

  var HeroTilt = {
    Tilt: Tilt,
    instances: [],
    init: function (el) {
      if (!el || el.__heroTilt) return el && el.__heroTilt;
      if (global.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return null;
      var hero = el.closest(".hero");
      if (!hero) return null;
      var instance = new Tilt(el, hero);
      el.__heroTilt = instance;
      HeroTilt.instances.push(instance);
      return instance;
    },
    initAll: function () {
      return Array.from(document.querySelectorAll(selector), HeroTilt.init).filter(Boolean);
    }
  };

  global.HeroTilt = HeroTilt;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", HeroTilt.initAll);
  else HeroTilt.initAll();
})(window);
