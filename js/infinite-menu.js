/* =========================================================
   InfiniteMenu — vanilla JS port of the React Bits component
   ---------------------------------------------------------
   Original: React + gl-matrix, WebGL2, a faceted sphere of
   image discs that you drag to spin. It snaps toward the
   nearest vertex and reports the active item, which drives the
   title / description / link overlays.

   This port keeps the original's pipeline (shaders, the
   icosahedron-to-sphere geometry, the arcball control, the
   texture atlas) and replaces two things:

     1. gl-matrix. Only 26 functions are used, so they are
        inlined below rather than pulling a 26KB dependency
        into a no-build static site. Column-major layout,
        identity initialisers and all - matching the library,
        because `mat4.create()` returning IDENTITY is load
        bearing: the original multiplies onto a fresh matrix.
     2. The React wrapper. A plain class owns the canvas, the
        overlay elements and the frame loop.

   Three deliberate departures, each measured:

     - The atlas cover-crops each image into its square cell
       instead of stretching it. The original's demo images are
       already square (fit=crop in the URL), so it never had to
       deal with a 16:9 poster.
     - The frame loop STOPS when the sphere has settled and no
       pointer is down. The original animates forever, because
       the snap slerp converges asymptotically. Same discipline
       as the rest of this site: no motion when the input is idle.
     - No WebGL2 (or a tainted canvas under file://) falls back
       to a plain grid of the same images rather than throwing.
   ========================================================= */
(function (global) {
  "use strict";

  /* =========================================================
     1. gl-matrix subset — column-major, identical semantics
     ========================================================= */
  var EPSILON_Q = 0.000001;

  var mat4 = {
    /* gl-matrix's create() returns an IDENTITY matrix, not zeros. */
    create: function () {
      return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    },
    copy: function (out, a) {
      for (var i = 0; i < 16; i++) out[i] = a[i];
      return out;
    },
    fromTranslation: function (out, v) {
      out[0] = 1; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = 1; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[10] = 1; out[11] = 0;
      out[12] = v[0]; out[13] = v[1]; out[14] = v[2]; out[15] = 1;
      return out;
    },
    fromScaling: function (out, v) {
      out[0] = v[0]; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = v[1]; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[10] = v[2]; out[11] = 0;
      out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
      return out;
    },
    multiply: function (out, a, b) {
      var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3],
          a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7],
          a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11],
          a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      var b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
      out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
      out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
      out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
      out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      return out;
    },
    /* View matrix looking from `eye` at `target`, as gl-matrix builds it. */
    targetTo: function (out, eye, target, up) {
      var eyex = eye[0], eyey = eye[1], eyez = eye[2];
      var upx = up[0], upy = up[1], upz = up[2];
      var z0 = eyex - target[0], z1 = eyey - target[1], z2 = eyez - target[2];
      var len = z0 * z0 + z1 * z1 + z2 * z2;
      if (len > 0) { len = 1 / Math.sqrt(len); z0 *= len; z1 *= len; z2 *= len; }
      var x0 = upy * z2 - upz * z1, x1 = upz * z0 - upx * z2, x2 = upx * z1 - upy * z0;
      len = x0 * x0 + x1 * x1 + x2 * x2;
      if (len > 0) { len = 1 / Math.sqrt(len); x0 *= len; x1 *= len; x2 *= len; }
      var y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
      out[0] = x0; out[1] = x1; out[2] = x2; out[3] = 0;
      out[4] = y0; out[5] = y1; out[6] = y2; out[7] = 0;
      out[8] = z0; out[9] = z1; out[10] = z2; out[11] = 0;
      out[12] = eyex; out[13] = eyey; out[14] = eyez; out[15] = 1;
      return out;
    },
    invert: function (out, a) {
      var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3],
          a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7],
          a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11],
          a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      var b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10,
          b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
          b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12,
          b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
          b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31,
          b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },
    perspective: function (out, fovy, aspect, near, far) {
      var f = 1.0 / Math.tan(fovy / 2), nf;
      out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[11] = -1;
      out[12] = 0; out[13] = 0; out[15] = 0;
      if (far != null && far !== Infinity) {
        nf = 1 / (near - far);
        out[10] = (far + near) * nf;
        out[14] = 2 * far * near * nf;
      } else {
        out[10] = -1;
        out[14] = -2 * near;
      }
      return out;
    }
  };

  var quat = {
    create: function () { return new Float32Array([0, 0, 0, 1]); },
    setAxisAngle: function (out, axis, rad) {
      var half = rad * 0.5, s = Math.sin(half);
      out[0] = s * axis[0]; out[1] = s * axis[1]; out[2] = s * axis[2]; out[3] = Math.cos(half);
      return out;
    },
    multiply: function (out, a, b) {
      var ax = a[0], ay = a[1], az = a[2], aw = a[3],
          bx = b[0], by = b[1], bz = b[2], bw = b[3];
      out[0] = ax * bw + aw * bx + ay * bz - az * by;
      out[1] = ay * bw + aw * by + az * bx - ax * bz;
      out[2] = az * bw + aw * bz + ax * by - ay * bx;
      out[3] = aw * bw - ax * bx - ay * by - az * bz;
      return out;
    },
    normalize: function (out, a) {
      var x = a[0], y = a[1], z = a[2], w = a[3];
      var len = x * x + y * y + z * z + w * w;
      if (len > 0) { len = 1 / Math.sqrt(len); out[0] = x * len; out[1] = y * len; out[2] = z * len; out[3] = w * len; }
      return out;
    },
    slerp: function (out, a, b, t) {
      var ax = a[0], ay = a[1], az = a[2], aw = a[3],
          bx = b[0], by = b[1], bz = b[2], bw = b[3];
      var cosom = ax * bx + ay * by + az * bz + aw * bw;
      var omega, sinom, scale0, scale1;
      cosom = cosom < -1 ? -1 : (cosom > 1 ? 1 : cosom);
      if (cosom < 0) { cosom = -cosom; bx = -bx; by = -by; bz = -bz; bw = -bw; }
      if (1.0 - cosom > EPSILON_Q) {
        omega = Math.acos(cosom);
        sinom = Math.sin(omega);
        scale0 = Math.sin((1.0 - t) * omega) / sinom;
        scale1 = Math.sin(t * omega) / sinom;
      } else {
        scale0 = 1.0 - t;
        scale1 = t;
      }
      out[0] = scale0 * ax + scale1 * bx;
      out[1] = scale0 * ay + scale1 * by;
      out[2] = scale0 * az + scale1 * bz;
      out[3] = scale0 * aw + scale1 * bw;
      return out;
    },
    conjugate: function (out, a) {
      out[0] = -a[0]; out[1] = -a[1]; out[2] = -a[2]; out[3] = a[3];
      return out;
    }
  };

  var vec2 = {
    create: function () { return new Float32Array(2); },
    fromValues: function (x, y) { var o = new Float32Array(2); o[0] = x; o[1] = y; return o; },
    set: function (out, x, y) { out[0] = x; out[1] = y; return out; },
    copy: function (out, a) { out[0] = a[0]; out[1] = a[1]; return out; },
    sub: function (out, a, b) { out[0] = a[0] - b[0]; out[1] = a[1] - b[1]; return out; },
    add: function (out, a, b) { out[0] = a[0] + b[0]; out[1] = a[1] + b[1]; return out; },
    scale: function (out, a, b) { out[0] = a[0] * b; out[1] = a[1] * b; return out; },
    sqrLen: function (a) { return a[0] * a[0] + a[1] * a[1]; }
  };

  var vec3 = {
    create: function () { return new Float32Array(3); },
    fromValues: function (x, y, z) { var o = new Float32Array(3); o[0] = x; o[1] = y; o[2] = z; return o; },
    normalize: function (out, a) {
      var x = a[0], y = a[1], z = a[2];
      var len = x * x + y * y + z * z;
      if (len > 0) { len = 1 / Math.sqrt(len); out[0] = a[0] * len; out[1] = a[1] * len; out[2] = a[2] * len; }
      return out;
    },
    scale: function (out, a, b) { out[0] = a[0] * b; out[1] = a[1] * b; out[2] = a[2] * b; return out; },
    cross: function (out, a, b) {
      var ax = a[0], ay = a[1], az = a[2], bx = b[0], by = b[1], bz = b[2];
      out[0] = ay * bz - az * by;
      out[1] = az * bx - ax * bz;
      out[2] = ax * by - ay * bx;
      return out;
    },
    dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    negate: function (out, a) { out[0] = -a[0]; out[1] = -a[1]; out[2] = -a[2]; return out; },
    squaredDistance: function (a, b) {
      var x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
      return x * x + y * y + z * z;
    },
    transformQuat: function (out, a, q) {
      var x = a[0], y = a[1], z = a[2], qx = q[0], qy = q[1], qz = q[2], qw = q[3];
      var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      out[0] = x + qw * tx + (qy * tz - qz * ty);
      out[1] = y + qw * ty + (qz * tx - qx * tz);
      out[2] = z + qw * tz + (qx * ty - qy * tx);
      return out;
    }
  };

  /* Reusable scratch for the 42 per-frame instance matrices. The original
     allocates ~10 Float32Arrays per instance per frame, which is real GC churn
     at 42 instances x 60fps; the maths is unchanged. */
  var S_neg = vec3.create(), S_trans = mat4.create(), S_look = mat4.create(),
      S_scale = mat4.create(), S_move = mat4.create();

  /* =========================================================
     2. Geometry (verbatim from the component)
     ========================================================= */
  function Face(a, b, c) { this.a = a; this.b = b; this.c = c; }

  function Vertex(x, y, z) {
    this.position = vec3.fromValues(x, y, z);
    this.normal = vec3.create();
    this.uv = vec2.create();
  }

  function Geometry() { this.vertices = []; this.faces = []; }

  Geometry.prototype.addVertex = function () {
    for (var i = 0; i < arguments.length; i += 3) {
      this.vertices.push(new Vertex(arguments[i], arguments[i + 1], arguments[i + 2]));
    }
    return this;
  };

  Geometry.prototype.addFace = function () {
    for (var i = 0; i < arguments.length; i += 3) {
      this.faces.push(new Face(arguments[i], arguments[i + 1], arguments[i + 2]));
    }
    return this;
  };

  Geometry.prototype.getMidPoint = function (ndxA, ndxB, cache) {
    var key = ndxA < ndxB ? "k_" + ndxB + "_" + ndxA : "k_" + ndxA + "_" + ndxB;
    if (Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
    var a = this.vertices[ndxA].position, b = this.vertices[ndxB].position;
    var ndx = this.vertices.length;
    cache[key] = ndx;
    this.addVertex((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
    return ndx;
  };

  Geometry.prototype.subdivide = function (divisions) {
    divisions = divisions || 1;
    var cache = {}, f = this.faces;
    for (var div = 0; div < divisions; ++div) {
      var newFaces = new Array(f.length * 4);
      for (var ndx = 0; ndx < f.length; ndx++) {
        var face = f[ndx];
        var mAB = this.getMidPoint(face.a, face.b, cache);
        var mBC = this.getMidPoint(face.b, face.c, cache);
        var mCA = this.getMidPoint(face.c, face.a, cache);
        var i = ndx * 4;
        newFaces[i + 0] = new Face(face.a, mAB, mCA);
        newFaces[i + 1] = new Face(face.b, mBC, mAB);
        newFaces[i + 2] = new Face(face.c, mCA, mBC);
        newFaces[i + 3] = new Face(mAB, mBC, mCA);
      }
      f = newFaces;
    }
    this.faces = f;
    return this;
  };

  Geometry.prototype.spherize = function (radius) {
    radius = radius == null ? 1 : radius;
    for (var i = 0; i < this.vertices.length; i++) {
      var v = this.vertices[i];
      vec3.normalize(v.normal, v.position);
      vec3.scale(v.position, v.normal, radius);
    }
    return this;
  };

  Geometry.prototype.data = function () {
    var v = this.vertices, i, n = v.length;
    var positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), uvs = new Float32Array(n * 2);
    for (i = 0; i < n; i++) {
      positions[i * 3] = v[i].position[0]; positions[i * 3 + 1] = v[i].position[1]; positions[i * 3 + 2] = v[i].position[2];
      normals[i * 3] = v[i].normal[0]; normals[i * 3 + 1] = v[i].normal[1]; normals[i * 3 + 2] = v[i].normal[2];
      uvs[i * 2] = v[i].uv[0]; uvs[i * 2 + 1] = v[i].uv[1];
    }
    var indices = new Uint16Array(this.faces.length * 3);
    for (i = 0; i < this.faces.length; i++) {
      indices[i * 3] = this.faces[i].a; indices[i * 3 + 1] = this.faces[i].b; indices[i * 3 + 2] = this.faces[i].c;
    }
    return { vertices: positions, indices: indices, normals: normals, uvs: uvs };
  };

  function IcosahedronGeometry() {
    Geometry.call(this);
    var t = Math.sqrt(5) * 0.5 + 0.5;
    this.addVertex(
      -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0,
      0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t,
      t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1
    );
    this.addFace(
      0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
      1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
      4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1
    );
  }
  IcosahedronGeometry.prototype = Object.create(Geometry.prototype);
  IcosahedronGeometry.prototype.constructor = IcosahedronGeometry;

  function DiscGeometry(steps, radius) {
    Geometry.call(this);
    steps = Math.max(4, steps || 4);
    radius = radius == null ? 1 : radius;
    var alpha = (2 * Math.PI) / steps;
    this.addVertex(0, 0, 0);
    this.vertices[this.vertices.length - 1].uv[0] = 0.5;
    this.vertices[this.vertices.length - 1].uv[1] = 0.5;
    for (var i = 0; i < steps; ++i) {
      var x = Math.cos(alpha * i), y = Math.sin(alpha * i);
      this.addVertex(radius * x, radius * y, 0);
      var last = this.vertices[this.vertices.length - 1];
      last.uv[0] = x * 0.5 + 0.5;
      last.uv[1] = y * 0.5 + 0.5;
      if (i > 0) this.addFace(0, i, i + 1);
    }
    this.addFace(0, steps, 1);
  }
  DiscGeometry.prototype = Object.create(Geometry.prototype);
  DiscGeometry.prototype.constructor = DiscGeometry;

  /* =========================================================
     3. Shaders and GL helpers (verbatim)
     ========================================================= */
  var discVertShaderSource = [
    "#version 300 es",
    "uniform mat4 uWorldMatrix;",
    "uniform mat4 uViewMatrix;",
    "uniform mat4 uProjectionMatrix;",
    "uniform vec3 uCameraPosition;",
    "uniform vec4 uRotationAxisVelocity;",
    "in vec3 aModelPosition;",
    "in vec3 aModelNormal;",
    "in vec2 aModelUvs;",
    "in mat4 aInstanceMatrix;",
    "out vec2 vUvs;",
    "out float vAlpha;",
    "flat out int vInstanceId;",
    "#define PI 3.141593",
    "void main() {",
    "    vec4 worldPosition = uWorldMatrix * aInstanceMatrix * vec4(aModelPosition, 1.);",
    "    vec3 centerPos = (uWorldMatrix * aInstanceMatrix * vec4(0., 0., 0., 1.)).xyz;",
    "    float radius = length(centerPos.xyz);",
    "    if (gl_VertexID > 0) {",
    "        vec3 rotationAxis = uRotationAxisVelocity.xyz;",
    "        float rotationVelocity = min(.15, uRotationAxisVelocity.w * 15.);",
    "        vec3 stretchDir = normalize(cross(centerPos, rotationAxis));",
    "        vec3 relativeVertexPos = normalize(worldPosition.xyz - centerPos);",
    "        float strength = dot(stretchDir, relativeVertexPos);",
    "        float invAbsStrength = min(0., abs(strength) - 1.);",
    "        strength = rotationVelocity * sign(strength) * abs(invAbsStrength * invAbsStrength * invAbsStrength + 1.);",
    "        worldPosition.xyz += stretchDir * strength;",
    "    }",
    "    worldPosition.xyz = radius * normalize(worldPosition.xyz);",
    "    gl_Position = uProjectionMatrix * uViewMatrix * worldPosition;",
    "    vAlpha = smoothstep(0.5, 1., normalize(worldPosition.xyz).z) * .9 + .1;",
    "    vUvs = aModelUvs;",
    "    vInstanceId = gl_InstanceID;",
    "}"
  ].join("\n");

  var discFragShaderSource = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uTex;",
    "uniform int uItemCount;",
    "uniform int uAtlasSize;",
    "out vec4 outColor;",
    "in vec2 vUvs;",
    "in float vAlpha;",
    "flat in int vInstanceId;",
    "void main() {",
    "    int itemIndex = vInstanceId % uItemCount;",
    "    int cellsPerRow = uAtlasSize;",
    "    int cellX = itemIndex % cellsPerRow;",
    "    int cellY = itemIndex / cellsPerRow;",
    "    vec2 cellSize = vec2(1.0) / vec2(float(cellsPerRow));",
    "    vec2 cellOffset = vec2(float(cellX), float(cellY)) * cellSize;",
    "    ivec2 texSize = textureSize(uTex, 0);",
    "    float imageAspect = float(texSize.x) / float(texSize.y);",
    "    float containerAspect = 1.0;",
    "    float scale = max(imageAspect / containerAspect, containerAspect / imageAspect);",
    "    vec2 st = vec2(vUvs.x, 1.0 - vUvs.y);",
    "    st = (st - 0.5) * scale + 0.5;",
    "    st = clamp(st, 0.0, 1.0);",
    "    st = st * cellSize + cellOffset;",
    "    outColor = texture(uTex, st);",
    "    outColor.a *= vAlpha;",
    "}"
  ].join("\n");

  function createShader(gl, type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    console.error("[infinite-menu] shader", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }

  function createProgram(gl, shaderSources, attribLocations) {
    var program = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach(function (type, ndx) {
      var shader = createShader(gl, type, shaderSources[ndx]);
      if (shader) gl.attachShader(program, shader);
    });
    if (attribLocations) {
      for (var attrib in attribLocations) {
        if (Object.prototype.hasOwnProperty.call(attribLocations, attrib)) {
          gl.bindAttribLocation(program, attribLocations[attrib], attrib);
        }
      }
    }
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    console.error("[infinite-menu] program", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  function makeBuffer(gl, data, usage) {
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return buf;
  }

  function makeVertexArray(gl, pairs, indices) {
    var va = gl.createVertexArray();
    gl.bindVertexArray(va);
    for (var i = 0; i < pairs.length; i++) {
      var buffer = pairs[i][0], loc = pairs[i][1], numElem = pairs[i][2];
      if (loc === -1) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, numElem, gl.FLOAT, false, 0, 0);
    }
    if (indices) {
      var indexBuffer = gl.createBuffer();
      gl.bindELEMENT_ARRAY_BUFFER = null;   // (no-op guard; kept for clarity)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return va;
  }

  function resizeCanvasToDisplaySize(canvas) {
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    var displayWidth = Math.round(canvas.clientWidth * dpr);
    var displayHeight = Math.round(canvas.clientHeight * dpr);
    var needResize = canvas.width !== displayWidth || canvas.height !== displayHeight;
    if (needResize) { canvas.width = displayWidth; canvas.height = displayHeight; }
    return needResize;
  }

  function createAndSetupTexture(gl, minFilter, magFilter, wrapS, wrapT) {
    var texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, magFilter);
    return texture;
  }

  /* =========================================================
     4. Arcball control (verbatim behaviour)
     ========================================================= */
  function ArcballControl(canvas, updateCallback) {
    this.canvas = canvas;
    this.updateCallback = updateCallback || function () { return null; };
    this.isPointerDown = false;
    this.orientation = quat.create();
    this.pointerRotation = quat.create();
    this.rotationVelocity = 0;
    this.rotationAxis = vec3.fromValues(1, 0, 0);
    this.snapDirection = vec3.fromValues(0, 0, -1);
    this.snapTargetDirection = null;
    this.EPSILON = 0.1;
    this.IDENTITY_QUAT = quat.create();
    this.pointerPos = vec2.create();
    this.previousPointerPos = vec2.create();
    this._rotationVelocity = 0;
    this._combinedQuat = quat.create();
    this._scratch = { a: vec3.create(), b: vec3.create(), mid: vec2.create(), cq: quat.create(), sq: quat.create(), t: vec3.create(), q: quat.create() };

    var self = this;
    this._onDown = function (e) {
      vec2.set(self.pointerPos, e.clientX, e.clientY);
      vec2.copy(self.previousPointerPos, self.pointerPos);
      self.isPointerDown = true;
      if (self.onWake) self.onWake();
    };
    this._onUp = function () { self.isPointerDown = false; };
    this._onMove = function (e) {
      if (self.isPointerDown) vec2.set(self.pointerPos, e.clientX, e.clientY);
    };
    canvas.addEventListener("pointerdown", this._onDown);
    canvas.addEventListener("pointerup", this._onUp);
    canvas.addEventListener("pointercancel", this._onUp);
    canvas.addEventListener("pointerleave", this._onUp);
    canvas.addEventListener("pointermove", this._onMove);
    canvas.style.touchAction = "none";
  }

  ArcballControl.prototype.update = function (deltaTime, targetFrameDuration) {
    targetFrameDuration = targetFrameDuration || 16;
    var s = this._scratch;
    var timeScale = deltaTime / targetFrameDuration + 0.00001;
    var angleFactor = timeScale;
    var snapRotation = s.sq;
    quat.setAxisAngle(snapRotation, this.rotationAxis, 0);   // identity

    if (this.isPointerDown) {
      var INTENSITY = 0.3 * timeScale;
      var ANGLE_AMPLIFICATION = 5 / timeScale;
      var midPointerPos = vec2.sub(s.mid, this.pointerPos, this.previousPointerPos);
      vec2.scale(midPointerPos, midPointerPos, INTENSITY);

      if (vec2.sqrLen(midPointerPos) > this.EPSILON) {
        vec2.add(midPointerPos, this.previousPointerPos, midPointerPos);
        var p = this.project(midPointerPos);
        var q = this.project(this.previousPointerPos);
        var a = vec3.normalize(s.a, p);
        var b = vec3.normalize(s.b, q);
        vec2.copy(this.previousPointerPos, midPointerPos);
        angleFactor *= ANGLE_AMPLIFICATION;
        this.quatFromVectors(a, b, this.pointerRotation, angleFactor);
      } else {
        quat.slerp(this.pointerRotation, this.pointerRotation, this.IDENTITY_QUAT, INTENSITY);
      }
    } else {
      var IDLE_INTENSITY = 0.1 * timeScale;
      quat.slerp(this.pointerRotation, this.pointerRotation, this.IDENTITY_QUAT, IDLE_INTENSITY);
      if (this.snapTargetDirection) {
        var SNAPPING_INTENSITY = 0.2;
        var sa = this.snapTargetDirection, sb = this.snapDirection;
        var sqrDist = vec3.squaredDistance(sa, sb);
        var distanceFactor = Math.max(0.1, 1 - sqrDist * 10);
        angleFactor *= SNAPPING_INTENSITY * distanceFactor;
        this.quatFromVectors(sa, sb, snapRotation, angleFactor);
      }
    }

    var combinedQuat = quat.multiply(s.cq, snapRotation, this.pointerRotation);
    this.orientation = quat.multiply(quat.create(), combinedQuat, this.orientation);
    quat.normalize(this.orientation, this.orientation);

    var RA_INTENSITY = 0.8 * timeScale;
    quat.slerp(this._combinedQuat, this._combinedQuat, combinedQuat, RA_INTENSITY);
    quat.normalize(this._combinedQuat, this._combinedQuat);

    var rad = Math.acos(this._combinedQuat[3]) * 2.0;
    var srad = Math.sin(rad / 2.0);
    var rv = 0;
    if (srad > 0.000001) {
      rv = rad / (2 * Math.PI);
      this.rotationAxis[0] = this._combinedQuat[0] / srad;
      this.rotationAxis[1] = this._combinedQuat[1] / srad;
      this.rotationAxis[2] = this._combinedQuat[2] / srad;
    }

    var RV_INTENSITY = 0.5 * timeScale;
    this._rotationVelocity += (rv - this._rotationVelocity) * RV_INTENSITY;
    this.rotationVelocity = this._rotationVelocity / timeScale;

    this.updateCallback(deltaTime);
  };

  ArcballControl.prototype.quatFromVectors = function (a, b, out, angleFactor) {
    var axis = vec3.cross(vec3.create(), a, b);
    vec3.normalize(axis, axis);
    var d = Math.max(-1, Math.min(1, vec3.dot(a, b)));
    var angle = Math.acos(d) * (angleFactor == null ? 1 : angleFactor);
    quat.setAxisAngle(out, axis, angle);
    return { q: out, axis: axis, angle: angle };
  };

  ArcballControl.prototype.project = function (pos) {
    var r = 2;
    var w = this.canvas.clientWidth;
    var h = this.canvas.clientHeight;
    var s = Math.max(w, h) - 1;
    var x = (2 * pos[0] - w - 1) / s;
    var y = (2 * pos[1] - h - 1) / s;
    var z = 0;
    var xySq = x * x + y * y;
    var rSq = r * r;
    if (xySq <= rSq / 2.0) z = Math.sqrt(rSq - xySq);
    else z = rSq / Math.sqrt(xySq);
    return vec3.fromValues(-x, y, z);
  };

  ArcballControl.prototype.destroy = function () {
    var c = this.canvas;
    c.removeEventListener("pointerdown", this._onDown);
    c.removeEventListener("pointerup", this._onUp);
    c.removeEventListener("pointercancel", this._onUp);
    c.removeEventListener("pointerleave", this._onUp);
    c.removeEventListener("pointermove", this._onMove);
  };

  /* =========================================================
     5. InfiniteGridMenu (verbatim behaviour, plain methods)
     ========================================================= */
  var TARGET_FRAME_DURATION = 1000 / 60;
  var SPHERE_RADIUS = 2;
  var CELL = 512;                 // atlas cell size, as the original

  function InfiniteGridMenu(canvas, items, onActiveItemChange, onMovementChange, onInit, scale) {
    this.TARGET_FRAME_DURATION = TARGET_FRAME_DURATION;
    this.SPHERE_RADIUS = SPHERE_RADIUS;
    this.canvas = canvas;
    this.items = items || [];
    this.onActiveItemChange = onActiveItemChange || function () {};
    this.onMovementChange = onMovementChange || function () {};
    this.scaleFactor = scale == null ? 1.0 : scale;
    this._time = 0;
    this._deltaTime = 0;
    this._frames = 0;
    this.camera = {
      matrix: mat4.create(),
      near: 0.1,
      far: 40,
      fov: Math.PI / 4,
      aspect: 1,
      position: vec3.fromValues(0, 0, 3 * this.scaleFactor),
      up: vec3.fromValues(0, 1, 0),
      matrices: { view: mat4.create(), projection: mat4.create(), inversProjection: mat4.create() }
    };
    this.nearestVertexIndex = null;
    this.smoothRotationVelocity = 0;
    this.movementActive = false;
    this.viewportSize = vec2.create();
    this.textureReady = false;
    this.textured = false;
    this.init(onInit);
  }

  InfiniteGridMenu.prototype.resize = function () {
    vec2.set(this.viewportSize, this.canvas.clientWidth, this.canvas.clientHeight);
    var gl = this.gl;
    if (resizeCanvasToDisplaySize(gl.canvas)) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    }
    this.updateProjectionMatrix(gl);
  };

  InfiniteGridMenu.prototype.run = function (time) {
    time = time || 0;
    this._deltaTime = Math.min(32, time - this._time);
    this._time = time;
    var deltaFrames = this._deltaTime / this.TARGET_FRAME_DURATION;
    this._frames += deltaFrames;
    this.animate(this._deltaTime);
    this.render();
    return this._deltaTime;
  };

  InfiniteGridMenu.prototype.init = function (onInit) {
    this.gl = this.canvas.getContext("webgl2", { antialias: true, alpha: true });
    var gl = this.gl;
    if (!gl) throw new Error("No WebGL 2 context");

    this.viewportSize = vec2.fromValues(this.canvas.clientWidth, this.canvas.clientHeight);

    this.discProgram = createProgram(gl, [discVertShaderSource, discFragShaderSource], {
      aModelPosition: 0, aModelNormal: 1, aModelUvs: 2, aInstanceMatrix: 3
    });
    if (!this.discProgram) throw new Error("shader program failed");

    this.discLocations = {
      aModelPosition: gl.getAttribLocation(this.discProgram, "aModelPosition"),
      aModelUvs: gl.getAttribLocation(this.discProgram, "aModelUvs"),
      aInstanceMatrix: gl.getAttribLocation(this.discProgram, "aInstanceMatrix"),
      uWorldMatrix: gl.getUniformLocation(this.discProgram, "uWorldMatrix"),
      uViewMatrix: gl.getUniformLocation(this.discProgram, "uViewMatrix"),
      uProjectionMatrix: gl.getUniformLocation(this.discProgram, "uProjectionMatrix"),
      uCameraPosition: gl.getUniformLocation(this.discProgram, "uCameraPosition"),
      uScaleFactor: gl.getUniformLocation(this.discProgram, "uScaleFactor"),
      uRotationAxisVelocity: gl.getUniformLocation(this.discProgram, "uRotationAxisVelocity"),
      uTex: gl.getUniformLocation(this.discProgram, "uTex"),
      uFrames: gl.getUniformLocation(this.discProgram, "uFrames"),
      uItemCount: gl.getUniformLocation(this.discProgram, "uItemCount"),
      uAtlasSize: gl.getUniformLocation(this.discProgram, "uAtlasSize")
    };

    this.discGeo = new DiscGeometry(56, 1);
    this.discBuffers = this.discGeo.data();
    this.discVAO = makeVertexArray(gl, [
      [makeBuffer(gl, this.discBuffers.vertices, gl.STATIC_DRAW), this.discLocations.aModelPosition, 3],
      [makeBuffer(gl, this.discBuffers.uvs, gl.STATIC_DRAW), this.discLocations.aModelUvs, 2]
    ], this.discBuffers.indices);

    this.icoGeo = new IcosahedronGeometry();
    this.icoGeo.subdivide(1).spherize(this.SPHERE_RADIUS);
    this.instancePositions = this.icoGeo.vertices.map(function (v) { return v.position; });
    this.DISC_INSTANCE_COUNT = this.icoGeo.vertices.length;
    this.initDiscInstances(this.DISC_INSTANCE_COUNT);

    this.worldMatrix = mat4.create();
    this.initTexture();

    var self = this;
    this.control = new ArcballControl(this.canvas, function (dt) { self.onControlUpdate(dt); });

    this.updateCameraMatrix();
    this.updateProjectionMatrix(gl);
    this.resize();

    if (onInit) onInit(this);
  };

  /* Atlas: one cell per item, cover-cropped. The original stretches whatever it
     is given, which is invisible with its own square demo images but mangles a
     16:9 poster. */
  InfiniteGridMenu.prototype.initTexture = function () {
    var gl = this.gl;
    var self = this;
    this.tex = createAndSetupTexture(gl, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);

    var itemCount = Math.max(1, this.items.length);
    this.atlasSize = Math.ceil(Math.sqrt(itemCount));
    var canvas = document.createElement("canvas");
    var ctx = canvas.getContext("2d");
    canvas.width = this.atlasSize * CELL;
    canvas.height = this.atlasSize * CELL;
    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    Promise.all(this.items.map(function (item) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = item.image;
      });
    })).then(function (images) {
      var drawn = 0;
      images.forEach(function (img, i) {
        if (!img) return;
        var iw = img.naturalWidth || img.width;
        var ih = img.naturalHeight || img.height;
        if (!iw || !ih) return;                 // SVG with no intrinsic size
        var x = (i % self.atlasSize) * CELL;
        var y = Math.floor(i / self.atlasSize) * CELL;
        var k = Math.max(CELL / iw, CELL / ih);
        ctx.drawImage(img, x + (CELL - iw * k) / 2, y + (CELL - ih * k) / 2, iw * k, ih * k);
        drawn++;
      });
      self.textured = drawn > 0;
      try {
        self.uploadAtlas(canvas);
        self.textureReady = true;
      } catch (err) {
        // A tainted canvas: images loaded from file:// are opaque origins, so
        // the browser refuses the upload. A data: URL is not cross-origin, so
        // try the pre-composited atlas before giving up.
        console.error("[infinite-menu] texture upload refused, trying the embedded atlas", err);
        self.useEmbeddedAtlas();
      }
    });
  };

  InfiniteGridMenu.prototype.uploadAtlas = function (source) {
    var gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  /* js/infinite-menu-atlas.js is a generated file (tools/build-menu-atlas.py)
     holding the same atlas as one base64 data URL. It lives in its own script
     so a hosted deployment never downloads it: the browser only asks for it
     after a texture upload has actually been refused. */
  InfiniteGridMenu.prototype.useEmbeddedAtlas = function () {
    var self = this;
    var cells = this.atlasSize;
    if (global.__infiniteMenuAtlas) {
      if (global.__infiniteMenuAtlas.cells === cells) this.uploadEmbedded(global.__infiniteMenuAtlas);
      else this.textureError();
      return;
    }
    var s = document.createElement("script");
    s.src = "js/infinite-menu-atlas.js";
    s.onload = function () {
      var a = global.__infiniteMenuAtlas;
      // the atlas is a fixed grid: a different item count needs it regenerated
      if (a && a.cells === cells) self.uploadEmbedded(a);
      else self.textureError();
    };
    s.onerror = function () { self.textureError(); };
    document.head.appendChild(s);
  };

  InfiniteGridMenu.prototype.uploadEmbedded = function (atlas) {
    var self = this;
    var img = new Image();
    img.onload = function () {
      try {
        self.uploadAtlas(img);
        self.textureReady = true;
        if (self.onTextureRecovered) self.onTextureRecovered();
      } catch (err) {
        console.error("[infinite-menu] embedded atlas refused too", err);
        self.textureError();
      }
    };
    img.onerror = function () { self.textureError(); };
    img.src = atlas.data;
  };

  InfiniteGridMenu.prototype.textureError = function () {
    if (this.onTextureError) this.onTextureError();
  };

  InfiniteGridMenu.prototype.initDiscInstances = function (count) {
    var gl = this.gl;
    this.discInstances = { matricesArray: new Float32Array(count * 16), matrices: [], buffer: gl.createBuffer() };
    for (var i = 0; i < count; ++i) {
      var m = new Float32Array(this.discInstances.matricesArray.buffer, i * 16 * 4, 16);
      m.set(mat4.create());
      this.discInstances.matrices.push(m);
    }
    gl.bindVertexArray(this.discVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.discInstances.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.discInstances.matricesArray.byteLength, gl.DYNAMIC_DRAW);
    var bytesPerMatrix = 16 * 4;
    for (var j = 0; j < 4; ++j) {
      var loc = this.discLocations.aInstanceMatrix + j;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, bytesPerMatrix, j * 4 * 4);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindVertexArray(null);
  };

  InfiniteGridMenu.prototype.animate = function (deltaTime) {
    var gl = this.gl;
    this.control.update(deltaTime, this.TARGET_FRAME_DURATION);

    var scale = 0.25;
    var SCALE_INTENSITY = 0.6;
    var positions = this.instancePositions;
    for (var ndx = 0; ndx < positions.length; ndx++) {
      var p = vec3.transformQuat(S_trans, positions[ndx], this.control.orientation);
      var s = (Math.abs(p[2]) / this.SPHERE_RADIUS) * SCALE_INTENSITY + (1 - SCALE_INTENSITY);
      var finalScale = s * scale;
      var matrix = this.discInstances.matrices[ndx];
      vec3.negate(S_neg, p);
      mat4.fromTranslation(S_move, S_neg);
      mat4.copy(matrix, S_move);
      mat4.targetTo(S_look, [0, 0, 0], p, [0, 1, 0]);
      mat4.multiply(matrix, matrix, S_look);
      mat4.fromScaling(S_scale, [finalScale, finalScale, finalScale]);
      mat4.multiply(matrix, matrix, S_scale);
      mat4.fromTranslation(S_move, [0, 0, -this.SPHERE_RADIUS]);
      mat4.multiply(matrix, matrix, S_move);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.discInstances.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.discInstances.matricesArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.smoothRotationVelocity = this.control.rotationVelocity;
  };

  InfiniteGridMenu.prototype.render = function () {
    var gl = this.gl;
    gl.useProgram(this.discProgram);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.uniformMatrix4fv(this.discLocations.uWorldMatrix, false, this.worldMatrix);
    gl.uniformMatrix4fv(this.discLocations.uViewMatrix, false, this.camera.matrices.view);
    gl.uniformMatrix4fv(this.discLocations.uProjectionMatrix, false, this.camera.matrices.projection);
    gl.uniform3f(this.discLocations.uCameraPosition,
      this.camera.position[0], this.camera.position[1], this.camera.position[2]);
    gl.uniform4f(this.discLocations.uRotationAxisVelocity,
      this.control.rotationAxis[0], this.control.rotationAxis[1], this.control.rotationAxis[2],
      this.smoothRotationVelocity * 1.1);

    gl.uniform1i(this.discLocations.uItemCount, Math.max(1, this.items.length));
    gl.uniform1i(this.discLocations.uAtlasSize, this.atlasSize);
    gl.uniform1f(this.discLocations.uFrames, this._frames);
    gl.uniform1f(this.discLocations.uScaleFactor, this.scaleFactor);
    gl.uniform1i(this.discLocations.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);

    gl.bindVertexArray(this.discVAO);
    gl.drawElementsInstanced(gl.TRIANGLES, this.discBuffers.indices.length, gl.UNSIGNED_SHORT, 0, this.DISC_INSTANCE_COUNT);
  };

  InfiniteGridMenu.prototype.updateCameraMatrix = function () {
    mat4.targetTo(this.camera.matrix, this.camera.position, [0, 0, 0], this.camera.up);
    mat4.invert(this.camera.matrices.view, this.camera.matrix);
  };

  InfiniteGridMenu.prototype.updateProjectionMatrix = function (gl) {
    this.camera.aspect = gl.canvas.clientWidth / gl.canvas.clientHeight;
    var height = this.SPHERE_RADIUS * 0.35;
    var distance = this.camera.position[2];
    if (this.camera.aspect > 1) {
      this.camera.fov = 2 * Math.atan(height / distance);
    } else {
      this.camera.fov = 2 * Math.atan(height / this.camera.aspect / distance);
    }
    mat4.perspective(this.camera.matrices.projection, this.camera.fov, this.camera.aspect,
      this.camera.near, this.camera.far);
    mat4.invert(this.camera.matrices.inversProjection, this.camera.matrices.projection);
  };

  InfiniteGridMenu.prototype.onControlUpdate = function (deltaTime) {
    var timeScale = deltaTime / this.TARGET_FRAME_DURATION + 0.0001;
    var damping = 5 / timeScale;
    var cameraTargetZ = 3 * this.scaleFactor;

    var isMoving = this.control.isPointerDown || Math.abs(this.smoothRotationVelocity) > 0.01;
    if (isMoving !== this.movementActive) {
      this.movementActive = isMoving;
      this.onMovementChange(isMoving);
    }

    if (!this.control.isPointerDown) {
      var nearestVertexIndex = this.findNearestVertexIndex();
      var itemIndex = nearestVertexIndex % Math.max(1, this.items.length);
      this.onActiveItemChange(itemIndex);
      var snapDirection = vec3.normalize(vec3.create(), this.getVertexWorldPosition(nearestVertexIndex));
      this.control.snapTargetDirection = snapDirection;
    } else {
      cameraTargetZ += this.control.rotationVelocity * 80 + 2.5;
      damping = 7 / timeScale;
    }

    this.camera.position[2] += (cameraTargetZ - this.camera.position[2]) / damping;
    this.updateCameraMatrix();
  };

  /* How much the sphere is still turning: |1 - |dot(prev, next)|| in quat space.
     Used to stop the loop once it has settled. */
  InfiniteGridMenu.prototype.turnAmount = function (prev) {
    var o = this.control.orientation;
    var d = Math.abs(prev[0] * o[0] + prev[1] * o[1] + prev[2] * o[2] + prev[3] * o[3]);
    prev[0] = o[0]; prev[1] = o[1]; prev[2] = o[2]; prev[3] = o[3];
    return 1 - Math.min(1, d);
  };

  InfiniteGridMenu.prototype.findNearestVertexIndex = function () {
    var n = this.control.snapDirection;
    var inv = quat.conjugate(quat.create(), this.control.orientation);
    var nt = vec3.transformQuat(vec3.create(), n, inv);
    var maxD = -1, nearestVertexIndex = 0;
    for (var i = 0; i < this.instancePositions.length; ++i) {
      var d = vec3.dot(nt, this.instancePositions[i]);
      if (d > maxD) { maxD = d; nearestVertexIndex = i; }
    }
    return nearestVertexIndex;
  };

  InfiniteGridMenu.prototype.getVertexWorldPosition = function (index) {
    return vec3.transformQuat(vec3.create(), this.instancePositions[index], this.control.orientation);
  };

  InfiniteGridMenu.prototype.destroy = function () {
    if (this.control) this.control.destroy();
    var ext = this.gl && this.gl.getExtension("WEBGL_lose_context");
    if (ext) ext.loseContext();
  };

  /* =========================================================
     6. The component: canvas + overlays + loop
     ========================================================= */
  var MOVE_EPS = 0.00002;         // quat delta per frame that counts as "still"
  var SETTLE_FRAMES = 12;

  function InfiniteMenu(container, options) {
    this.el = container;
    this.o = options || {};
    this.items = (this.o.items && this.o.items.length) ? this.o.items : [];
    this.scale = this.o.scale == null ? 1.0 : this.o.scale;
    this.backgroundColor = this.o.backgroundColor || "#141414";
    this.reduceMotion = !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.raf = 0;
    this._prevQuat = new Float32Array(4);
    this._still = 0;
    this._activeIndex = -1;
    this._movementActive = false;
    this.build();
  }

  InfiniteMenu.prototype.build = function () {
    var self = this;
    // the component sets both, as the original does: the CSS variable feeds the
    // action button's outline, the background paints the canvas backdrop
    this.el.style.setProperty("--infinite-menu-background", this.backgroundColor);
    this.el.style.backgroundColor = this.backgroundColor;

    var canvas = document.createElement("canvas");
    canvas.className = "infinite-menu__canvas";
    canvas.setAttribute("aria-hidden", "true");
    this.canvas = canvas;
    this.el.appendChild(canvas);

    // the scrim keeps the overlaid text readable over the image field
    var scrim = document.createElement("div");
    scrim.className = "infinite-menu__scrim";
    this.el.appendChild(scrim);
    this.scrimEl = scrim;

    var overlay = document.createElement("div");
    overlay.className = "infinite-menu__overlay";
    overlay.innerHTML =
      '<h3 class="face-title" aria-live="polite"></h3>' +
      '<p class="face-description"></p>' +
      '<button type="button" class="action-button" aria-label="Open this work">' +
      '<span class="action-button-icon" aria-hidden="true">&#x2197;</span></button>';
    this.el.appendChild(overlay);

    this.titleEl = overlay.querySelector(".face-title");
    this.descEl = overlay.querySelector(".face-description");
    this.buttonEl = overlay.querySelector(".action-button");
    this.buttonEl.addEventListener("click", function () { self.openActive(); });

    // The flat list is also the no-WebGL / tainted-canvas fallback, and the
    // accessible text alternative for the canvas.
    var list = document.createElement("ul");
    list.className = "infinite-menu__fallback";
    list.setAttribute("aria-label", "Selected work");
    this.items.forEach(function (it) {
      var li = document.createElement("li");
      li.innerHTML = '<img alt="" loading="lazy" src="' + it.image + '">' +
        '<span class="infinite-menu__fallback-title">' + (it.title || "") + "</span>";
      list.appendChild(li);
    });
    this.el.appendChild(list);
    this.listEl = list;
    // "drag the sphere" is wrong advice once there is no sphere
    this.hintEl = this.el.parentNode ? this.el.parentNode.querySelector(".showcase__hint") : null;

    var gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!gl) {
      this.fail("no webgl2");
      return;
    }

    try {
      this.menu = new InfiniteGridMenu(
        canvas,
        this.items,
        function (i) { self.setActive(i); },
        function (moving) { self.setMoving(moving); },
        null,
        this.scale
      );
    } catch (err) {
      console.error("[infinite-menu] init failed", err);
      this.fail("init failed");
      return;
    }

    this.menu.onTextureError = function () { self.fail("texture blocked"); };
    // the embedded atlas landed after all: clear any failure and redraw
    this.menu.onTextureRecovered = function () {
      if (self.failed) {
        self.failed = null;
        self.el.classList.remove("is-failed");
        if (self.noteEl) { self.noteEl.remove(); self.noteEl = null; }
        if (self.hintEl) self.hintEl.style.display = "";
      }
      self.wake();
    };

    this._onResize = function () { if (self.menu) { self.menu.resize(); self.wake(); } };
    global.addEventListener("resize", this._onResize);

    if (this.menu.control) this.menu.control.onWake = function () { self.wake(); };

    this.menu.resize();
    this.menu.run(performance.now());
    this.loop();
    this.el.classList.add("is-ready");
  };

  /* Fallback: a flat grid of the same images. The usual reason is file://, where
     the browser taints the atlas canvas and refuses the texture upload, so say so
     instead of leaving an unexplained grid. */
  InfiniteMenu.prototype.fail = function (why) {
    this.failed = why;
    this.el.classList.add("is-failed");
    if (this.menu) { this.menu.destroy(); this.menu = null; }
    if (!this.noteEl) {
      var note = document.createElement("p");
      note.className = "infinite-menu__note";
      note.textContent = location.protocol === "file:"
        ? "The 3D sphere needs a local server (canvas images are blocked on file://). Drop the same folder into any static host, or run `python -m http.server` here."
        : "The 3D sphere needs WebGL 2 — this browser reports it unavailable. Here is the same work as a flat grid.";
      this.el.insertBefore(note, this.listEl);
      this.noteEl = note;
      if (this.hintEl) this.hintEl.style.display = "none";
    }
  };

  InfiniteMenu.prototype.setActive = function (index) {
    if (index === this._activeIndex) return;
    this._activeIndex = index;
    var item = this.items[index % this.items.length];
    if (!item) return;
    this.titleEl.textContent = item.title || "";
    this.descEl.textContent = item.description || "";
    this.el.setAttribute("data-active-item", item.title || "");
  };

  InfiniteMenu.prototype.setMoving = function (moving) {
    if (this._movementActive === moving) return;
    this._movementActive = moving;
    this.el.classList.toggle("is-moving", moving);
  };

  InfiniteMenu.prototype.openActive = function () {
    var item = this.items[this._activeIndex % this.items.length];
    if (!item || !item.link) return;
    if (item.link.charAt(0) === "#") {
      // single page: scroll to the section instead of opening a tab
      var target = document.querySelector(item.link);
      if (target) target.scrollIntoView({ behavior: this.reduceMotion ? "auto" : "smooth", block: "start" });
      return;
    }
    global.open(item.link, "_blank", "noopener");
  };

  InfiniteMenu.prototype.wake = function () {
    if (this.failed || !this.menu) return;
    this._still = 0;
    if (this.raf) return;
    var self = this;
    this.raf = global.requestAnimationFrame(function (t) { self.loop(t); });
  };

  InfiniteMenu.prototype.loop = function (t) {
    this.raf = 0;
    if (this.failed || !this.menu) return;
    if (t == null) t = performance.now();
    this.menu.run(t);

    // Stop once the sphere has settled and no pointer is down: the original
    // animates forever because its snap slerp only converges asymptotically.
    var turn = this.menu.turnAmount(this._prevQuat);
    var dragging = this.menu.control && this.menu.control.isPointerDown;
    if (this.reduceMotion || (!dragging && turn < MOVE_EPS)) {
      this._still++;
      if (this._still > SETTLE_FRAMES) return;         // parked: no callback pending
    } else {
      this._still = 0;
    }
    var self = this;
    this.raf = global.requestAnimationFrame(function (tt) { self.loop(tt); });
  };

  InfiniteMenu.prototype.destroy = function () {
    if (this.raf) global.cancelAnimationFrame(this.raf);
    this.raf = 0;
    global.removeEventListener("resize", this._onResize);
    if (this.menu) this.menu.destroy();
    this.menu = null;
    if (this.el) this.el.innerHTML = "";
  };

  /* =========================================================
     7. Site wiring
     ========================================================= */
  global.InfiniteMenu = InfiniteMenu;

  /* The inlined gl-matrix subset, exported for inspection: the port's numbers
     can be diffed against the real library (references/infinite-menu-port.md). */
  InfiniteMenu._glMatrix = { mat4: mat4, quat: quat, vec2: vec2, vec3: vec3 };

  /* The work shown on the sphere. Rasters only: the seven portfolio SVGs carry
     a viewBox but no intrinsic width/height, which canvas drawImage refuses, so
     they would come out as blank cells. Replace an entry here to swap a work. */
  InfiniteMenu.SITE_ITEMS = [
    { image: "assets/images/retouch/photo-01.jpg", title: "Photo Edit · 01", description: "Street frame, graded in monochrome", link: "#work" },
    { image: "assets/images/retouch/photo-02.jpg", title: "Photo Edit · 02", description: "Portrait retouch and tone", link: "#work" },
    { image: "assets/images/retouch/photo-03.jpg", title: "Photo Edit · 03", description: "Available light, Sha Tin", link: "#work" },
    { image: "assets/images/retouch/landscape-retouch.jpg", title: "Landscape Retouch", description: "Composite clean-up and colour", link: "#work" },
    { image: "assets/images/retouch/alien.jpg", title: "外星人 · Alien", description: "Photoshop composite", link: "#work" },
    { image: "assets/images/retouch/desert-whale.jpg", title: "沙漠鲸鱼 · Desert Whale", description: "Surreal montage", link: "#work" },
    { image: "assets/images/retouch/vegetable-traffic-light.jpg", title: "蔬菜红绿灯", description: "Object swap study", link: "#work" },
    { image: "assets/images/retouch/banana-duck.jpg", title: "香蕉鸭 · Banana Duck", description: "Product composite", link: "#work" },
    { image: "assets/images/motion-01-poster.jpg", title: "Motion Graphic", description: "Title sequence frame", link: "#work" },
    { image: "assets/images/motion-02-poster.jpg", title: "Motion Showreel", description: "After Effects reel", link: "#work" },
    { image: "assets/images/motion-03-poster.jpg", title: "Motion Graphic · 03", description: "Kinetic typography", link: "#work" },
    { image: "assets/images/motion-04-poster.jpg", title: "Motion Graphic · 04", description: "Transition study", link: "#work" },
    { image: "assets/images/motion-05-poster.jpg", title: "Motion Graphic · 05", description: "Logo build", link: "#work" },
    { image: "assets/images/motion-06-poster.jpg", title: "Logo Animation", description: "Ident animation", link: "#work" },
    { image: "assets/images/video-01-poster.jpg", title: "Edit Showreel", description: "Cut and grade, Premiere Pro", link: "#work" },
    { image: "assets/images/vfx-01-poster.jpg", title: "Effects Showreel", description: "Compositing and keying", link: "#work" }
  ];

  InfiniteMenu.init = function (el, options) {
    if (!el) return null;
    if (el.__infiniteMenu) return el.__infiniteMenu;
    var inst = new InfiniteMenu(el, options || {});
    el.__infiniteMenu = inst;
    return inst;
  };

  /* Options come from data-* on the container; `data-items="site"` means the
     list above. */
  InfiniteMenu.autoInit = function () {
    var nodes = document.querySelectorAll("[data-infinite-menu]");
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var raw = el.getAttribute("data-items");
      var items = (raw === "site" || !raw) ? InfiniteMenu.SITE_ITEMS : JSON.parse(raw);
      var inst = InfiniteMenu.init(el, {
        items: items,
        scale: parseFloat(el.getAttribute("data-scale")) || 1.0,
        backgroundColor: el.getAttribute("data-background-color") || "#141414"
      });
      if (inst) out.push(inst);
    }
    return out;
  };

  function boot() {
    try {
      InfiniteMenu.autoInit();
    } catch (err) {
      console.error("[infinite-menu] boot failed", err);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
