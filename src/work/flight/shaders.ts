// GLSL for the flight. Colours are treated as display (sRGB) values end to end,
// so the hex values in the palettes are what you see on screen.

export const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
const mat2 ROT2 = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = ROT2 * p; a *= 0.5; } return s; }
float fbm3(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * noise(p); p = ROT2 * p; a *= 0.5; } return s; }
float ridged(vec2 p) {
  float a = 0.5, s = 0.0, w = 1.0;
  for (int i = 0; i < 5; i++) { float n = 1.0 - abs(noise(p) * 2.0 - 1.0); n *= n; s += n * a * w; w = clamp(n * 1.6, 0.0, 1.0); p = ROT2 * p; a *= 0.5; }
  return s;
}
`;

/** Shared light uniforms. */
const LIGHT = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uSkyAmb;
uniform vec3 uGroundAmb;
uniform vec3 uRimCol;
uniform float uFlash;
`;

/* ---------- toon-painted solids: bodies, heads, rider, crests, rings ---------- */

export const TOON_V = /* glsl */ `
uniform float uThick;
varying vec3 vN;
varying vec3 vW;
varying vec2 vUv;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 wn = normalize(mat3(modelMatrix) * normal);
#ifdef OUTLINE
  wp.xyz += wn * uThick;
#endif
  vN = wn;
  vW = wp.xyz;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const TOON_F = /* glsl */ `
${LIGHT}
uniform vec3 uCol;
uniform float uRimAmt;
uniform float uSpec;
uniform float uEmit;
#ifdef USE_MAP
uniform sampler2D uMap;
uniform vec2 uRep;
#endif
varying vec3 vN;
varying vec3 vW;
varying vec2 vUv;
void main() {
#ifdef OUTLINE
  gl_FragColor = vec4(uCol, 1.0);
#else
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  vec3 base = uCol;
#ifdef USE_MAP
  base *= texture2D(uMap, vUv * uRep).rgb;
#endif
  float nl = dot(n, uSun);
  float wrap = clamp((nl + 0.3) / 1.3, 0.0, 1.0);
  float d = mix(wrap, smoothstep(0.32, 0.58, wrap), 0.6);
  vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5);
  vec3 col = base * (amb + uSunCol * d);
  float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float back = pow(max(dot(-v, uSun), 0.0), 2.0);
  col += uRimCol * fr * (0.22 + 1.1 * back) * uRimAmt;
  col += uSunCol * pow(max(dot(reflect(-uSun, n), v), 0.0), 36.0) * uSpec;
  col += base * (uFlash * 0.5 + uEmit);
  gl_FragColor = vec4(col, 1.0);
#endif
}`;

/* ---------- wings: one painted sheet each, bent at shoulder and wrist ---------- */

export const WING_V = /* glsl */ `
attribute vec2 sc;
uniform float uTime;
uniform float uSpan;
uniform float uChord;
uniform float uRootX;
uniform float uMirror;
uniform float uA1;
uniform float uA2;
uniform float uTwist;
uniform float uSweep;
uniform float uFlut;
uniform float uExt;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  float s = sc.x;
  float c = sc.y * uExt;
  float x = s * uSpan;
  float zc = c * uChord - 0.12 + s * s * uSweep;
  float tw = uTwist * s;
  float h = -(zc - 0.2) * sin(tw);
  zc = 0.2 + (zc - 0.2) * cos(tw);
  h += sin(uTime * 24.0 + s * 11.0 + c * 4.0) * uFlut * s * c;
  // feathers droop a little toward the trailing edge
  h -= c * c * 0.16;
  float w = 0.45 * uSpan;
  float ang;
  vec2 p;
  if (x < w) {
    ang = uA1;
    p = vec2(x * cos(ang) - h * sin(ang), x * sin(ang) + h * cos(ang));
  } else {
    float a2 = uA1 + uA2;
    float r = x - w;
    ang = a2;
    p = vec2(w * cos(uA1), w * sin(uA1)) + vec2(r * cos(a2) - h * sin(a2), r * sin(a2) + h * cos(a2));
  }
  vec3 pos = vec3((p.x + uRootX) * uMirror, p.y, zc);
  vN = normalize(mat3(modelMatrix) * vec3(-sin(ang) * uMirror, cos(ang), -c * 0.25));
  vUv = vec2(s, 1.0 - c);
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/** Painted feathers, lit like the solids, glowing through when the sun is behind. */
export const FEATHER_F = /* glsl */ `
${LIGHT}
uniform sampler2D uMap;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.5) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vW);
  float nl = dot(n, uSun);
  float wrap = clamp((nl + 0.45) / 1.45, 0.0, 1.0);
  vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5);
  vec3 col = t.rgb * (amb + uSunCol * mix(wrap, smoothstep(0.3, 0.6, wrap), 0.5));
  float back = pow(max(dot(-v, uSun), 0.0), 3.0);
  col += t.rgb * uSunCol * back * 0.9;
  float fr = pow(1.0 - abs(dot(n, v)), 4.0);
  col += uRimCol * fr * 0.25;
  col += t.rgb * uFlash * 0.5;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Flames streaming off the whole back half of the fire bird's wings, in cel-shaded bands. */
export const FLAME_F = /* glsl */ `
${NOISE}
uniform float uTime;
uniform float uExt;
varying vec2 vUv;
void main() {
  // c: 0 at the leading edge, ~1 at the feather tips, up to uExt past them
  float c = (1.0 - vUv.y) * uExt;
  float s = vUv.x;
  // where the feathers end along this span position (the painted wing is ~0.86 deep, more at the tip)
  float edge = mix(0.86, 0.98, smoothstep(0.55, 1.0, s));
  float d = c - edge * 0.55;
  if (d < 0.0) discard;
  float n = fbm3(vec2(s * 11.0 - uTime * 0.6, d * 3.2 - uTime * 4.2));
  float n2 = noise(vec2(s * 26.0, d * 7.0 - uTime * 6.0));
  // tongues: tall where noise is high, gone near the root of the wing
  float reach = (0.35 + 0.9 * n + 0.25 * n2) * smoothstep(0.03, 0.28, s) * (0.75 + 0.45 * s);
  float f = 1.0 - d / max(reach, 0.001);
  if (f <= 0.0) discard;
  // three flat colour bands like painted fire: red edge, orange, yellow core
  vec3 col = f > 0.62 ? vec3(1.0, 0.9, 0.45) : f > 0.3 ? vec3(1.0, 0.56, 0.14) : vec3(0.88, 0.2, 0.06);
  float a = smoothstep(0.0, 0.08, f);
  gl_FragColor = vec4(col, a);
}`;

/** Painted card (fan tails): ripples along its length. */
export const CARD_V = /* glsl */ `
uniform float uTime;
uniform float uW;
uniform float uLen;
uniform float uAmp;
uniform float uTilt;
uniform float uExt;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  float u = uv.x - 0.5;
  float v = (1.0 - uv.y) * uExt;
  vec3 p = vec3(u * uW * (1.0 + v * 0.15), v * uLen * uTilt, v * uLen);
  p.y += sin(uTime * 6.0 - v * 4.0) * 0.08 * v * uAmp - v * v * 0.25;
  p.x += sin(uTime * 4.0 - v * 3.0) * 0.06 * v * uAmp;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, -0.2));
  vW = wp.xyz;
  vUv = vec2(uv.x, 1.0 - v);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/** Procedural flame tongue on a card (crest and tail tip of the fire bird). Additive. */
export const FLAMECARD_F = /* glsl */ `
${NOISE}
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
void main() {
  float y = vUv.y;
  float x = vUv.x - 0.5;
  float n = fbm3(vec2(vUv.x * 4.0 + uSeed, y * 3.0 - uTime * 3.5));
  float w = pow(max(1.0 - y, 0.0), 0.6) * 0.42 * (0.7 + n * 0.7);
  x += (n - 0.5) * 0.25 * y;
  float f = clamp(1.0 - abs(x) / max(w, 0.001), 0.0, 1.0) * smoothstep(1.0, 0.55, y) * smoothstep(0.0, 0.08, y + 0.02);
  if (f < 0.05) discard;
  vec3 col = f > 0.6 ? vec3(1.0, 0.9, 0.45) : f > 0.28 ? vec3(1.0, 0.56, 0.14) : vec3(0.88, 0.2, 0.06);
  gl_FragColor = vec4(col, smoothstep(0.05, 0.14, f));
}`;

/** Long ribbon tail feathers (ice bird). */
export const RIBBON_V = /* glsl */ `
uniform float uTime;
uniform float uSide;
uniform float uLen;
uniform float uBoost;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
vec3 spine(float v) {
  float t = uTime;
  float k = v * v;
  return vec3(
    uSide * (0.12 + v * 0.5) + sin(t * 2.1 - v * 4.2 + uSide * 1.3) * 0.9 * k,
    -v * 1.1 + sin(t * 1.7 - v * 3.6 + uSide) * 0.7 * k * (1.0 - uBoost * 0.5),
    v * uLen
  );
}
void main() {
  float v = uv.y;
  float u = uv.x - 0.5;
  vec3 p = spine(v);
  vec3 tg = normalize(spine(v + 0.01) - p);
  float tw = sin(uTime * 1.9 - v * 3.0 + uSide * 2.0) * 1.1 + uSide * 0.4;
  vec3 side = normalize(vec3(cos(tw), sin(tw), 0.0));
  side = normalize(side - tg * dot(side, tg));
  float w = mix(0.2, 0.34, smoothstep(0.0, 0.25, v)) * mix(1.0, 0.45, v);
  p += side * u * w * 2.0;
  vec3 nrm = normalize(cross(tg, side));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * nrm);
  vW = wp.xyz;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const RIBBON_F = /* glsl */ `
${LIGHT}
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uInk;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vW);
  vec3 base = mix(uA, uB, smoothstep(0.0, 0.9, vUv.y));
  // fine lengthwise lines, like the barbs of a long feather
  float lines = abs(fract(vUv.x * 5.0) - 0.5);
  base *= 0.9 + 0.1 * smoothstep(0.0, 0.12, lines);
  float edge = smoothstep(0.42, 0.5, abs(vUv.x - 0.5));
  float nl = dot(n, uSun);
  float wrap = clamp((nl + 0.4) / 1.4, 0.0, 1.0);
  vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5);
  vec3 col = base * (amb + uSunCol * mix(wrap, smoothstep(0.3, 0.6, wrap), 0.5));
  // glossy sheen band
  float sp = pow(max(dot(reflect(-uSun, n), v), 0.0), 18.0);
  col += vec3(1.0) * sp * 0.55;
  col += uRimCol * pow(1.0 - abs(dot(n, v)), 3.0) * 0.35;
  col += base * pow(max(dot(-v, uSun), 0.0), 3.0) * uSunCol * 0.8;
  col = mix(col, uInk, edge * 0.55);
  col += base * uFlash * 0.5;
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------- the world below ---------- */

export const WORLD_U = /* glsl */ `
uniform float uWorld;
uniform float uScroll;
uniform float uTime;
uniform vec3 uFogCol;
uniform float uFogDen;
uniform vec3 uZenith;
uniform vec3 uHorizon;
`;

const HEIGHT = /* glsl */ `
float height(vec2 p) {
  if (uWorld < 0.5) {
    // snow peaks with a valley and a frozen river
    float r = ridged(p * 0.0062 + vec2(3.7, 1.3));
    float h = pow(r, 1.5) * 78.0 - 12.0;
    // the flock flies down a valley with a frozen river, peaks on both sides
    float path = abs(p.x - sin(p.y * 0.003) * 22.0);
    h = mix(-13.0 + fbm3(p * 0.02) * 6.0, h, smoothstep(12.0, 95.0, path));
    return h + fbm3(p * 0.03) * 3.0;
  } else if (uWorld < 1.5) {
    // a sunset sea with jagged rock islands
    float n = fbm(p * 0.0038 + 3.1);
    float isl = smoothstep(0.56, 0.78, n);
    float sp = ridged(p * 0.018);
    return isl * (8.0 + sp * 28.0) - 6.0 + (n - 0.5) * 5.0;
  }
  // green plains, sandstone mesas and a winding river
  float n = fbm(p * 0.0048 + 7.0);
  float mesa = smoothstep(0.56, 0.62, n);
  float terr = floor(n * 7.0) / 7.0;
  float h = n * 12.0 + mesa * (10.0 + terr * 14.0);
  float path = abs(p.x - sin(p.y * 0.004) * 25.0 - (fbm3(p * 0.01) - 0.5) * 30.0);
  h -= (1.0 - smoothstep(5.0, 38.0, path)) * 14.0;
  return h + fbm3(p * 0.04) * 2.0;
}
float waterLevel() { return uWorld < 0.5 ? -9.0 : uWorld < 1.5 ? 0.0 : -0.5; }
`;

export const TERRAIN_V = /* glsl */ `
${WORLD_U}
${NOISE}
${HEIGHT}
varying vec3 vW;
varying vec3 vN;
varying vec2 vQ;
varying float vH;
void main() {
  vec2 q = vec2(position.x, position.z - uScroll);
  float h = height(q);
  float e = 2.0;
  float hx = height(q + vec2(e, 0.0));
  float hz = height(q + vec2(0.0, e));
  float wl = waterLevel();
  vec3 n = normalize(vec3(h - hx, e, h - hz));
  vH = h;
  float y = max(h, wl);
  if (h < wl) n = vec3(0.0, 1.0, 0.0);
  vec4 wp = modelMatrix * vec4(position.x, position.y + y, position.z, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vQ = q;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const TERRAIN_F = /* glsl */ `
${WORLD_U}
${LIGHT}
${NOISE}
float waterLevel() { return uWorld < 0.5 ? -9.0 : uWorld < 1.5 ? 0.0 : -0.5; }
varying vec3 vW;
varying vec3 vN;
varying vec2 vQ;
varying float vH;
vec3 skyAt(vec3 d) {
  float e = clamp(d.y, 0.0, 1.0);
  return mix(uHorizon, uZenith, pow(e, 0.55));
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  float wl = waterLevel();
  bool water = vH < wl;
  float det = fbm3(vQ * 0.09);
  float det2 = noise(vQ * 0.6);
  float slope = 1.0 - n.y;
  vec3 col;
  float spec = 0.0;
  if (water) {
    // waves: perturb the normal with scrolling noise
    vec2 wq = vQ * 0.25 + vec2(uTime * 0.6, uTime * 0.9);
    float a = noise(wq), b = noise(wq + vec2(5.2, 1.3));
    n = normalize(vec3((a - 0.5) * 0.35, 1.0, (b - 0.5) * 0.35));
    vec3 r = reflect(-v, n);
    float fres = 0.08 + 0.85 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 deep = uWorld < 0.5 ? vec3(0.52, 0.72, 0.84) : uWorld < 1.5 ? vec3(0.27, 0.16, 0.27) : vec3(0.26, 0.45, 0.5);
    if (uWorld < 0.5) deep = mix(deep, vec3(0.86, 0.94, 0.98), smoothstep(0.4, 0.7, det)); // ice on the lake
    col = mix(deep, skyAt(r), fres);
    float s = max(dot(r, uSun), 0.0);
    spec = pow(s, 160.0) * 3.0 + pow(s, 14.0) * (uWorld > 0.5 && uWorld < 1.5 ? 0.6 : 0.15);
    col += uSunCol * spec;
    // shallow edge foam
    col = mix(col, vec3(0.95), smoothstep(wl - 0.9, wl - 0.1, vH) * 0.5);
  } else {
    if (uWorld < 0.5) {
      vec3 rock = mix(vec3(0.33, 0.38, 0.5), vec3(0.46, 0.5, 0.62), det);
      vec3 snow = mix(vec3(0.86, 0.91, 0.97), vec3(0.98, 0.99, 1.0), det2);
      vec3 meadow = mix(vec3(0.46, 0.62, 0.62), vec3(0.6, 0.74, 0.72), det);
      float snowAmt = smoothstep(0.42, 0.25, slope + (det - 0.5) * 0.25) * smoothstep(-4.0, 10.0, vH + det * 10.0);
      col = mix(rock, snow, snowAmt);
      col = mix(meadow, col, smoothstep(-8.0, 4.0, vH + det * 6.0));
    } else if (uWorld < 1.5) {
      vec3 rock = mix(vec3(0.4, 0.24, 0.26), vec3(0.58, 0.36, 0.32), det);
      vec3 moss = vec3(0.46, 0.36, 0.24);
      col = mix(rock, moss, smoothstep(0.2, 0.05, slope) * 0.6);
      col = mix(vec3(0.85, 0.62, 0.45), col, smoothstep(0.3, 2.2, vH - wl)); // sand
    } else {
      vec3 grass = mix(vec3(0.33, 0.5, 0.22), vec3(0.5, 0.63, 0.28), det);
      grass = mix(grass, vec3(0.27, 0.42, 0.2), smoothstep(0.55, 0.75, det2) * 0.6);
      float strata = 0.5 + 0.5 * sin(vH * 1.6 + det * 3.0);
      vec3 cliff = mix(vec3(0.62, 0.45, 0.27), vec3(0.8, 0.64, 0.4), strata);
      col = mix(grass, cliff, smoothstep(0.22, 0.42, slope));
      col = mix(vec3(0.72, 0.66, 0.5), col, smoothstep(0.2, 1.5, vH - wl)); // river banks
    }
    float nl = dot(n, uSun);
    float diff = clamp((nl + 0.15) / 1.15, 0.0, 1.0);
    vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5);
    col *= amb + uSunCol * diff * 1.15;
    // warm rim on sun-facing slopes when the sun is low
    col += uSunCol * pow(max(nl, 0.0), 6.0) * (uWorld > 0.5 && uWorld < 1.5 ? 0.5 : 0.1);
  }
  // shadows of clouds drifting over the land
  float cs = smoothstep(0.48, 0.72, fbm3((vQ + vec2(uTime * 4.0, uTime * 6.0)) * 0.0075));
  col *= 1.0 - cs * (uWorld > 1.5 ? 0.45 : 0.3);
  col += col * uFlash * 0.8;
  float fog = 1.0 - exp(-pow(dist * uFogDen, 1.6));
  col = mix(col, uFogCol, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export const SKY_V = /* glsl */ `
varying vec3 vD;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vD = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w * 0.9999;
}`;

export const SKY_F = /* glsl */ `
${WORLD_U}
${LIGHT}
${NOISE}
uniform float uSkyClouds;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  float e = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(e, 0.0, 1.0), 0.55));
  if (e < 0.0) col = mix(uHorizon, uFogCol, smoothstep(0.0, -0.08, e));
  float s = max(dot(d, uSun), 0.0);
  // high clouds
  if (e > 0.0) {
    vec2 p = d.xz / (e + 0.12) * 1.4 + vec2(uTime * 0.01, uTime * 0.004);
    float c = smoothstep(0.48, 0.82, fbm(p)) * uSkyClouds * smoothstep(0.0, 0.18, e);
    vec3 cc = mix(uCloudShade, uCloudLit, smoothstep(0.4, 0.9, fbm3(p * 1.7 + 4.0)) * 0.6 + s * 0.4);
    col = mix(col, cc, c);
  }
  col += uSunCol * (pow(s, 900.0) * 5.0 + pow(s, 10.0) * 0.35 + pow(s, 3.0) * 0.12);
  col += vec3(0.6, 0.7, 0.9) * uFlash * 0.8;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Cumulus billboards, one instance per cloud, wrapped along the flight path on the GPU. */
export const CLOUD_V = /* glsl */ `
attribute vec4 aP; // x, y, z, size
attribute vec3 aV; // atlas cell, rotation, parallax
uniform float uScroll;
uniform float uZMin;
uniform float uZLen;
varying vec2 vUv;
varying float vFade;
varying float vDist;
varying vec3 vW;
void main() {
  float z = mod(aP.z + uScroll * aV.z - uZMin, uZLen) + uZMin;
  vec4 wp = modelMatrix * vec4(aP.x, aP.y, z, 1.0);
  vec4 mv = viewMatrix * wp;
  float c = cos(aV.y), s = sin(aV.y);
  vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  mv.xy += q * aP.w;
  float cell = aV.x;
  vUv = (position.xy + 0.5) * 0.5 + vec2(mod(cell, 2.0), floor(cell / 2.0)) * 0.5;
  vFade = smoothstep(uZMin, uZMin + 60.0, z) * smoothstep(6.0, 26.0, -mv.z);
  vDist = -mv.z;
  vW = wp.xyz;
  gl_Position = projectionMatrix * mv;
}`;

export const CLOUD_F = /* glsl */ `
${LIGHT}
uniform sampler2D uMap;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uFogCol;
uniform float uFogDen;
uniform float uOpacity;
varying vec2 vUv;
varying float vFade;
varying float vDist;
varying vec3 vW;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vFade * uOpacity;
  if (a < 0.01) discard;
  vec3 v = normalize(cameraPosition - vW);
  float back = pow(max(dot(-v, uSun), 0.0), 4.0);
  vec3 col = mix(uCloudShade, uCloudLit, smoothstep(0.2, 0.95, t.r));
  col += uSunCol * back * smoothstep(0.6, 0.0, t.a) * 0.9; // silver lining when backlit
  col += vec3(0.7, 0.8, 1.0) * uFlash;
  float fog = 1.0 - exp(-pow(vDist * uFogDen, 1.6));
  col = mix(col, uFogCol, clamp(fog, 0.0, 1.0) * 0.85);
  gl_FragColor = vec4(col, a);
}`;

/* ---------- speed streaks near the flock ---------- */

export const STREAK_V = /* glsl */ `
attribute vec4 aA; // x, y, z0, speed
attribute vec3 aB; // length, width, alpha
attribute vec3 aC; // colour
uniform float uS;
uniform float uBoost;
uniform float uR;
uniform vec3 uTint;
varying vec2 vQ;
varying vec3 vC;
varying float vA;
void main() {
  float z = mod(aA.z + uS * aA.w, 2.0 * uR) - uR;
  float len = aB.x * (1.0 + uBoost * 1.8);
  vec3 p = vec3(aA.x + position.x * aB.y, aA.y, z - position.y * len);
  vQ = position.xy;
  vC = aC * uTint;
  vA = aB.z * (1.0 - smoothstep(uR * 0.6, uR, abs(z))) * (0.55 + uBoost * 0.45);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

export const STREAK_F = /* glsl */ `
varying vec2 vQ;
varying vec3 vC;
varying float vA;
void main() {
  float w = mix(1.0, 0.1, vQ.y);
  if (abs(vQ.x) * 2.0 > w) discard;
  gl_FragColor = vec4(vC, vA);
}`;

/* ---------- glowing particles ---------- */

export const PART_V = /* glsl */ `
attribute vec3 aCol;
attribute float aSz;
attribute float aAl;
uniform float uPx;
varying vec3 vC;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = min(aSz * uPx / -mv.z, 90.0);
  vC = aCol;
  vA = aAl;
  gl_Position = projectionMatrix * mv;
}`;

/** Ambient weather around the flock: snow, embers or sparks. Wrapped on the GPU. */
export const DUST_V = /* glsl */ `
attribute vec4 aP; // x, y, z, phase
uniform float uS;
uniform float uTime;
uniform float uPx;
uniform float uSize;
uniform float uRise;
varying float vA;
void main() {
  vec3 p = aP.xyz;
  p.z = mod(p.z + uS * 0.9, 140.0) - 110.0;
  p.y += uRise * uTime * (0.5 + aP.w);
  p.y = mod(p.y + 20.0, 40.0) - 20.0;
  p.x += sin(uTime * 1.3 + aP.w * 9.0) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = min(uSize * (0.5 + aP.w) * uPx / -mv.z, 40.0);
  vA = smoothstep(-110.0, -80.0, p.z) * smoothstep(30.0, 10.0, p.z) * (0.55 + 0.45 * sin(uTime * 5.0 + aP.w * 40.0));
  gl_Position = projectionMatrix * mv;
}`;

export const DUST_F = /* glsl */ `
uniform vec3 uCol;
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = dot(q, q);
  if (d > 0.25) discard;
  gl_FragColor = vec4(uCol, vA * smoothstep(0.25, 0.0, d));
}`;

export const PART_F = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = dot(q, q);
  if (d > 0.25 || vA <= 0.0) discard;
  float core = smoothstep(0.25, 0.0, d);
  gl_FragColor = vec4(vC * (1.0 + core * 0.6), vA * core);
}`;

/** Plain textured card (flame tongues). */
export const FLAT_V = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/* ---------- lightning ---------- */

export const BOLT_V = /* glsl */ `
attribute float aA;
varying float vA;
varying float vX;
void main() {
  vA = aA;
  vX = uv.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

export const BOLT_F = /* glsl */ `
varying float vA;
varying float vX;
void main() {
  float e = 1.0 - abs(vX * 2.0 - 1.0);
  float a = vA * e * e;
  vec3 col = mix(vec3(0.75, 0.8, 1.0), vec3(1.0), e);
  gl_FragColor = vec4(col, a);
}`;
