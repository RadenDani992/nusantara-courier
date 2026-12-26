// A tiny hand-written WebGL1 engine: no library, no assets, no network.
// One solid shader lights everything (sun + hemisphere sky + fog +
// procedural grain), plus dedicated shaders for the sunset sky, the
// reflective water, the golden route ribbon and soft particles.

export const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

// Column-major 4x4 matrices, just the operations the game needs.
export const M4 = {
  identity: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  },
  perspective(fovY, aspect, near, far) {
    const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0,
      0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  },
  lookAt(eye, center, up) {
    const z = V3.norm(V3.sub(eye, center));
    const x = V3.norm(V3.cross(up, z));
    const y = V3.cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -V3.dot(x, eye), -V3.dot(y, eye), -V3.dot(z, eye), 1];
  },
  translate(x, y, z) { const m = M4.identity(); m[12] = x; m[13] = y; m[14] = z; return m; },
  scale(x, y, z) { const m = M4.identity(); m[0] = x; m[5] = y; m[10] = z; return m; },
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  apply(m, p) {
    return [
      m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
      m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
    ];
  },
  applyDir(m, p) {
    return V3.norm([
      m[0] * p[0] + m[4] * p[1] + m[8] * p[2],
      m[1] * p[0] + m[5] * p[1] + m[9] * p[2],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2],
    ]);
  },
};

const NOISE_GLSL = `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), u.x),
             mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), u.x), u.y);
}
float fbm2(vec2 p){ return vnoise(p) * 0.65 + vnoise(p * 2.13) * 0.35; }
`;

const SOLID_VERT = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aGlow;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vWorld; varying vec3 vNor; varying vec3 vCol; varying float vGlow;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNor);
  vCol = aCol; vGlow = aGlow;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;

const SOLID_FRAG = `
precision highp float;
varying vec3 vWorld; varying vec3 vNor; varying vec3 vCol; varying float vGlow;
uniform vec3 uSunDir; uniform vec3 uCamPos; uniform vec3 uTint;
uniform vec3 uFogColor; uniform float uFogDensity; uniform float uPhase;
uniform float uAlpha; uniform float uTime;
${''}
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), u.x),
             mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), u.x), u.y);
}
void main(){
  vec3 N = normalize(vNor);
  if (!gl_FrontFacing) N = -N;
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorld);
  // Procedural grain so flat low-poly faces still read as textured
  // ground, wood and stone up close.
  float grain = vnoise(vWorld.xz * 3.1 + vWorld.y * 1.7);
  vec3 albedo = vCol * uTint * (0.86 + grain * 0.26);
  float wrap = clamp((dot(N, L) + 0.28) / 1.28, 0.0, 1.0);
  vec3 sunCol = mix(vec3(1.25, 0.72, 0.42), vec3(1.05, 0.5, 0.34), uPhase);
  vec3 skyAmb = mix(vec3(0.42, 0.5, 0.72), vec3(0.2, 0.26, 0.48), uPhase);
  vec3 gndAmb = mix(vec3(0.36, 0.3, 0.26), vec3(0.16, 0.14, 0.2), uPhase);
  vec3 amb = mix(gndAmb, skyAmb, N.y * 0.5 + 0.5);
  vec3 col = albedo * (amb * 0.85 + sunCol * wrap * 1.05);
  vec3 H = normalize(L + V);
  col += sunCol * pow(max(dot(N, H), 0.0), 42.0) * 0.16;
  // Lantern glass, windows and lava carry their own light, stronger
  // as dusk falls.
  col += vCol * vGlow * (0.3 + uPhase * 0.85);
  float d = length(uCamPos - vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
  col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, uAlpha);
}`;

const SKY_VERT = `
attribute vec2 aPos; varying vec2 vClip;
void main(){ vClip = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;

const SKY_FRAG = `
precision highp float;
varying vec2 vClip;
uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uFwd;
uniform float uTanHalf; uniform float uAspect;
uniform vec3 uSunDir; uniform float uPhase; uniform float uTime;
${NOISE_GLSL}
void main(){
  vec3 dir = normalize(uFwd + uRight * vClip.x * uTanHalf * uAspect
                             + uUp * vClip.y * uTanHalf);
  float h = clamp(dir.y, -0.12, 1.0);
  vec3 horizon = mix(vec3(1.0, 0.62, 0.36), vec3(0.92, 0.42, 0.34), uPhase);
  vec3 mid = mix(vec3(0.98, 0.55, 0.52), vec3(0.55, 0.3, 0.52), uPhase);
  vec3 zenith = mix(vec3(0.3, 0.42, 0.78), vec3(0.1, 0.14, 0.4), uPhase);
  vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
  col = mix(col, zenith, smoothstep(0.18, 0.75, h));
  float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.55, 0.25) * pow(sunAmt, 8.0) * 0.55;
  col += vec3(1.0, 0.72, 0.4) * pow(sunAmt, 160.0) * 0.85;
  col += vec3(1.3, 0.95, 0.7) * smoothstep(0.99965, 0.99985, sunAmt) * 1.6;
  // Stretched sunset clouds, lit from below.
  if (dir.y > 0.015) {
    vec2 cuv = dir.xz / (dir.y + 0.18);
    float cl = fbm2(cuv * 1.35 + vec2(uTime * 0.004, 0.0));
    float cover = smoothstep(0.52, 0.78, cl) * smoothstep(0.015, 0.14, dir.y)
                * (1.0 - smoothstep(0.45, 0.85, dir.y));
    vec3 cloudCol = mix(vec3(0.98, 0.62, 0.55), vec3(0.42, 0.3, 0.55), uPhase)
                  + vec3(0.5, 0.22, 0.08) * pow(sunAmt, 3.0);
    col = mix(col, cloudCol, cover * 0.75);
  }
  // First stars as the lanterns take over.
  vec3 sp = floor(dir * 220.0);
  float star = step(0.9985, hash21(sp.xy + sp.z * 17.0));
  col += vec3(0.9, 0.93, 1.0) * star * uPhase * smoothstep(0.15, 0.6, dir.y);
  gl_FragColor = vec4(col, 1.0);
}`;

const WATER_VERT = `
attribute vec3 aPos;
uniform mat4 uMVP;
varying vec3 vWorld;
void main(){ vWorld = aPos; gl_Position = uMVP * vec4(aPos, 1.0); }`;

const WATER_FRAG = `
precision highp float;
varying vec3 vWorld;
uniform vec3 uCamPos; uniform vec3 uSunDir; uniform float uTime;
uniform float uPhase; uniform vec3 uFogColor; uniform float uFogDensity;
uniform vec4 uIslands[6];
${NOISE_GLSL}
float islandDepth(vec2 p){
  float best = 99.0;
  for (int i = 0; i < 6; i++) {
    vec2 d = (p - uIslands[i].xy) / uIslands[i].zw;
    best = min(best, length(d));
  }
  return best;
}
void main(){
  vec2 p = vWorld.xz;
  float t = uTime;
  // Two scrolling noise fields perturb the normal: living water.
  float e = 0.55;
  vec2 q1 = p * 0.32 + vec2(t * 0.055, t * 0.032);
  vec2 q2 = p * 0.95 - vec2(t * 0.07, -t * 0.045);
  float hC = vnoise(q1) * 0.7 + vnoise(q2) * 0.3;
  float hX = vnoise(q1 + vec2(e * 0.32, 0.0)) * 0.7 + vnoise(q2 + vec2(e * 0.95, 0.0)) * 0.3;
  float hZ = vnoise(q1 + vec2(0.0, e * 0.32)) * 0.7 + vnoise(q2 + vec2(0.0, e * 0.95)) * 0.3;
  vec3 N = normalize(vec3(-(hX - hC) * 1.5, 1.0, -(hZ - hC) * 1.5));
  vec3 V = normalize(uCamPos - vWorld);
  vec3 L = normalize(uSunDir);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 deep = mix(vec3(0.05, 0.23, 0.34), vec3(0.03, 0.11, 0.24), uPhase);
  vec3 shallow = mix(vec3(0.16, 0.52, 0.55), vec3(0.08, 0.3, 0.42), uPhase);
  float depth = islandDepth(p);
  vec3 col = mix(shallow, deep, smoothstep(1.0, 1.45, depth));
  vec3 skyRef = mix(vec3(0.95, 0.55, 0.42), vec3(0.45, 0.3, 0.55), uPhase);
  col = mix(col, skyRef, clamp(fres * 0.85 + 0.08, 0.0, 1.0));
  // The sun's glitter path across the strait.
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 240.0);
  col += vec3(1.3, 0.75, 0.42) * spec * 2.4;
  col += vec3(1.0, 0.6, 0.35) * pow(max(dot(N, H), 0.0), 24.0) * 0.22;
  // Foam lace where the water meets each beach, breathing with time.
  float foamBand = smoothstep(1.1, 1.02, depth) * smoothstep(0.94, 1.0, depth);
  float foamN = vnoise(p * 1.6 + vec2(0.0, t * 0.12));
  float foam = foamBand * smoothstep(0.42, 0.72, foamN + 0.18 * sin(t * 1.3 + depth * 40.0));
  col = mix(col, vec3(0.98, 0.95, 0.9), clamp(foam, 0.0, 1.0) * 0.85);
  float d = length(uCamPos - vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
  col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 0.94);
}`;

const RIBBON_VERT = `
attribute vec3 aPos; attribute vec3 aCol; attribute float aGlow;
uniform mat4 uMVP;
varying vec3 vCol; varying float vS;
void main(){ vCol = aCol; vS = aGlow; gl_Position = uMVP * vec4(aPos, 1.0); }`;

const RIBBON_FRAG = `
precision highp float;
varying vec3 vCol; varying float vS;
uniform float uTime; uniform float uAlpha;
void main(){
  float dash = smoothstep(0.0, 0.25, fract(vS - uTime * 0.55))
             * smoothstep(0.85, 0.6, fract(vS - uTime * 0.55));
  if (dash < 0.03) discard;
  gl_FragColor = vec4(vCol * 1.35, uAlpha * dash);
}`;

const POINTS_VERT = `
attribute vec3 aPos; attribute vec4 aCol; attribute float aSize;
uniform mat4 uMVP; uniform float uScale;
varying vec4 vCol;
void main(){
  vCol = aCol;
  vec4 mv = uMVP * vec4(aPos, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(1.0, -mv.z), 1.0, 64.0);
  gl_Position = mv;
}`;

const POINTS_FRAG = `
precision highp float;
varying vec4 vCol;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.08, length(c));
  gl_FragColor = vec4(vCol.rgb, vCol.a * a);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('shader: ' + gl.getShaderInfoLog(sh));
  }
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('link: ' + gl.getProgramInfoLog(p));
  }
  const uni = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    uni[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name);
  }
  const att = {};
  const m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < m; i++) {
    const info = gl.getActiveAttrib(p, i);
    att[info.name] = gl.getAttribLocation(p, info.name);
  }
  return { p, uni, att };
}

// Geometry builder: push coloured, optionally glowing primitives under
// a transform stack, then upload once. Static scenery is one mesh.
export class Builder {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.glow = [];
    this.m = M4.identity(); this.stack = [];
  }
  push() { this.stack.push(this.m); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  translate(x, y, z) { this.m = M4.mul(this.m, M4.translate(x, y, z)); return this; }
  rotateX(a) { this.m = M4.mul(this.m, M4.rotX(a)); return this; }
  rotateY(a) { this.m = M4.mul(this.m, M4.rotY(a)); return this; }
  rotateZ(a) { this.m = M4.mul(this.m, M4.rotZ(a)); return this; }
  scale(x, y, z) { this.m = M4.mul(this.m, M4.scale(x, y, z)); return this; }

  vert(p, n, color, glow) {
    const w = M4.apply(this.m, p);
    const wn = M4.applyDir(this.m, n);
    this.pos.push(w[0], w[1], w[2]);
    this.nor.push(wn[0], wn[1], wn[2]);
    this.col.push(color[0], color[1], color[2]);
    this.glow.push(glow || 0);
  }
  tri(a, b, c, color, glow = 0) {
    const n = V3.norm(V3.cross(V3.sub(b, a), V3.sub(c, a)));
    this.vert(a, n, color, glow); this.vert(b, n, color, glow); this.vert(c, n, color, glow);
    return this;
  }
  quad(a, b, c, d, color, glow = 0) {
    return this.tri(a, b, c, color, glow).tri(a, c, d, color, glow);
  }
  // Axis-aligned box centred at origin-ish: w,h,d full extents.
  box(w, h, d, color, glow = 0) {
    const x = w / 2, y = h / 2, z = d / 2;
    const c = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z],
               [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
    this.quad(c[4], c[5], c[6], c[7], color, glow);
    this.quad(c[1], c[0], c[3], c[2], color, glow);
    this.quad(c[5], c[1], c[2], c[6], color, glow);
    this.quad(c[0], c[4], c[7], c[3], color, glow);
    this.quad(c[7], c[6], c[2], c[3], color, glow);
    this.quad(c[0], c[1], c[5], c[4], color, glow);
    return this;
  }
  // Cylinder / cone along Y, base at y=0, top radius rTop at y=h.
  cyl(rBot, rTop, h, seg, color, glow = 0, capTop = true) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
      this.quad(p(rBot, a0, 0), p(rBot, a1, 0), p(rTop, a1, h), p(rTop, a0, h), color, glow);
      if (capTop && rTop > 0.001) this.tri([0, h, 0], p(rTop, a0, h), p(rTop, a1, h), color, glow);
    }
    return this;
  }
  sphere(r, seg, rings, color, glow = 0) {
    for (let j = 0; j < rings; j++) {
      const t0 = (j / rings) * Math.PI, t1 = ((j + 1) / rings) * Math.PI;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        const p = (t, a) => [r * Math.sin(t) * Math.cos(a), r * Math.cos(t), r * Math.sin(t) * Math.sin(a)];
        const n = (t, a) => V3.norm(p(t, a));
        const quadPts = [p(t0, a0), p(t0, a1), p(t1, a1), p(t1, a0)];
        const quadN = [n(t0, a0), n(t0, a1), n(t1, a1), n(t1, a0)];
        for (const idx of [0, 1, 2, 0, 2, 3]) this.vert(quadPts[idx], quadN[idx], color, glow);
      }
    }
    return this;
  }
  // Triangular prism roof: ridge along Z, base w x d, height h, base y=0.
  prism(w, h, d, color, glow = 0) {
    const x = w / 2, z = d / 2;
    const a = [-x, 0, -z], b = [x, 0, -z], c = [x, 0, z], e = [-x, 0, z];
    const r0 = [0, h, -z], r1 = [0, h, z];
    this.quad(a, r0, r1, e, color, glow);
    this.quad(b, c, r1, r0, color, glow);
    this.tri(a, b, r0, color, glow);
    this.tri(c, e, r1, color, glow);
    return this;
  }
  upload(gl) {
    const mk = (arr) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return buf;
    };
    return {
      count: this.pos.length / 3,
      pos: mk(this.pos), nor: mk(this.nor), col: mk(this.col), glow: mk(this.glow),
    };
  }
}

export class Engine {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    this.solid = program(gl, SOLID_VERT, SOLID_FRAG);
    this.sky = program(gl, SKY_VERT, SKY_FRAG);
    this.water = program(gl, WATER_VERT, WATER_FRAG);
    this.ribbon = program(gl, RIBBON_VERT, RIBBON_FRAG);
    this.points = program(gl, POINTS_VERT, POINTS_FRAG);
    const tri = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.skyTri = tri;
    this.sunDir = V3.norm([-0.78, 0.3, -0.42]);
    this.phase = 0.25;
    this.time = 0;
  }
  fogColor() {
    const a = [0.93, 0.55, 0.42], b = [0.4, 0.27, 0.48], t = this.phase;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  bindAttribs(prog, mesh) {
    const gl = this.gl;
    const bind = (loc, buf, size) => {
      if (loc === undefined || loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bind(prog.att.aPos, mesh.pos, 3);
    if (mesh.nor) bind(prog.att.aNor, mesh.nor, 3);
    if (mesh.col) bind(prog.att.aCol, mesh.col, 3);
    if (mesh.glow) bind(prog.att.aGlow, mesh.glow, 1);
  }
  drawSky(cam) {
    const gl = this.gl, pr = this.sky;
    gl.useProgram(pr.p);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyTri);
    gl.enableVertexAttribArray(pr.att.aPos);
    gl.vertexAttribPointer(pr.att.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(pr.uni.uRight, cam.right);
    gl.uniform3fv(pr.uni.uUp, cam.up);
    gl.uniform3fv(pr.uni.uFwd, cam.fwd);
    gl.uniform1f(pr.uni.uTanHalf, cam.tanHalf);
    gl.uniform1f(pr.uni.uAspect, cam.aspect);
    gl.uniform3fv(pr.uni.uSunDir, this.sunDir);
    gl.uniform1f(pr.uni.uPhase, this.phase);
    gl.uniform1f(pr.uni.uTime, this.time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
  }
  drawSolid(mesh, vp, model, camPos, tint = [1, 1, 1], alpha = 1) {
    const gl = this.gl, pr = this.solid;
    gl.useProgram(pr.p);
    this.bindAttribs(pr, mesh);
    gl.uniformMatrix4fv(pr.uni.uMVP, false, M4.mul(vp, model));
    gl.uniformMatrix4fv(pr.uni.uModel, false, model);
    gl.uniform3fv(pr.uni.uSunDir, this.sunDir);
    gl.uniform3fv(pr.uni.uCamPos, camPos);
    gl.uniform3fv(pr.uni.uTint, tint);
    gl.uniform3fv(pr.uni.uFogColor, this.fogColor());
    gl.uniform1f(pr.uni.uFogDensity, 0.0038);
    gl.uniform1f(pr.uni.uPhase, this.phase);
    gl.uniform1f(pr.uni.uAlpha, alpha);
    gl.uniform1f(pr.uni.uTime, this.time);
    if (alpha < 1) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    }
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    if (alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }
  drawWater(mesh, vp, camPos, islands3D) {
    const gl = this.gl, pr = this.water;
    gl.useProgram(pr.p);
    this.bindAttribs(pr, mesh);
    gl.uniformMatrix4fv(pr.uni.uMVP, false, vp);
    gl.uniform3fv(pr.uni.uCamPos, camPos);
    gl.uniform3fv(pr.uni.uSunDir, this.sunDir);
    gl.uniform1f(pr.uni.uTime, this.time);
    gl.uniform1f(pr.uni.uPhase, this.phase);
    gl.uniform3fv(pr.uni.uFogColor, this.fogColor());
    gl.uniform1f(pr.uni.uFogDensity, 0.0038);
    gl.uniform4fv(pr.uni.uIslands, islands3D);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    gl.disable(gl.BLEND);
  }
  drawRibbon(mesh, vp, alpha = 0.95) {
    const gl = this.gl, pr = this.ribbon;
    gl.useProgram(pr.p);
    this.bindAttribs(pr, mesh);
    gl.uniformMatrix4fv(pr.uni.uMVP, false, vp);
    gl.uniform1f(pr.uni.uTime, this.time);
    gl.uniform1f(pr.uni.uAlpha, alpha);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  drawPoints(data, count, vp, heightPx) {
    const gl = this.gl, pr = this.points;
    if (!this.pointBuf) this.pointBuf = gl.createBuffer();
    gl.useProgram(pr.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pointBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const stride = 8 * 4;
    gl.enableVertexAttribArray(pr.att.aPos);
    gl.vertexAttribPointer(pr.att.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(pr.att.aCol);
    gl.vertexAttribPointer(pr.att.aCol, 4, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(pr.att.aSize);
    gl.vertexAttribPointer(pr.att.aSize, 1, gl.FLOAT, false, stride, 28);
    gl.uniformMatrix4fv(pr.uni.uMVP, false, vp);
    gl.uniform1f(pr.uni.uScale, heightPx * 0.9);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
