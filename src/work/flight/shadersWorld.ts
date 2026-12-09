// GLSL for the painted world layers of the flight.
import { NOISE } from './shaders';

const FOG = /* glsl */ `
uniform vec3 uFogCol;
uniform float uFogNear;
uniform float uFogFar;
uniform float uFlash;
vec3 fogged(vec3 col, float dist) {
  float f = smoothstep(uFogNear, uFogFar, dist);
  return mix(col, uFogCol, f * f * (3.0 - 2.0 * f));
}
`;

/** Painted sky and horizon, looked up by view direction so it stays put as the camera moves. */
export const BACK_V = /* glsl */ `
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
varying vec3 vD;
void main() {
  vec4 v = uInvProj * vec4(position.xy, 1.0, 1.0);
  vD = mat3(uCamWorld) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

export const BACK_F = /* glsl */ `
uniform sampler2D uMap;
uniform float uHorizon;
uniform float uDrift;
uniform vec3 uFogCol;
uniform float uFlash;
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  float e = asin(clamp(d.y, -1.0, 1.0));
  float a = atan(d.x, -d.z);
  vec2 uv = vec2(0.5 + a / 1.75 + uDrift, uHorizon + e * (1.0 - uHorizon) / 0.44);
  vec3 col = uv.y < 0.0 ? uFogCol : texture2D(uMap, vec2(uv.x, min(uv.y, 0.999))).rgb;
  col += vec3(0.75, 0.82, 1.0) * uFlash * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Tiled painted plane (ground, or the cloud deck), scrolling under the flock. */
export const PLANE_V = /* glsl */ `
uniform float uScroll;
uniform float uTile;
varying vec2 vUv;
varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vUv = vec2(wp.x, wp.z - uScroll) / uTile;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const GROUND_F = /* glsl */ `
${NOISE}
${FOG}
uniform sampler2D uMap;
uniform sampler2D uDeck;
uniform float uTime;
uniform float uShadow;
uniform float uDeckTile;
uniform float uScroll;
uniform vec3 uTint;
uniform float uSea;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
varying vec2 vUv;
varying vec3 vW;
void main() {
  vec3 col = texture2D(uMap, vUv).rgb * uTint;
  // big soft light and dark patches so the tiling doesn't show
  float n = fbm3(vUv * 0.35);
  col *= 0.86 + 0.28 * n;
  if (uSea > 0.5) {
    // sun path glittering on the sea
    vec3 v = normalize(cameraPosition - vW);
    vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
    float s = max(dot(r, normalize(uSunDir)), 0.0);
    float tw = noise(vUv * 60.0 + vec2(0.0, uTime * 3.0));
    col += uSunCol * (pow(s, 40.0) * 0.9 + pow(s, 400.0) * 2.0) * (0.4 + tw);
  }
  // shadows of the cloud deck, offset by the sun
  vec2 du = vec2(vW.x - 60.0, vW.z - uScroll - 90.0) / uDeckTile;
  float sh = texture2D(uDeck, du).a;
  col *= 1.0 - sh * uShadow;
  col = fogged(col, length(cameraPosition - vW));
  col += col * uFlash * 0.6;
  gl_FragColor = vec4(col, 1.0);
}`;

export const DECK_F = /* glsl */ `
${FOG}
uniform sampler2D uMap;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vW;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float dist = length(cameraPosition - vW);
  float a = t.a * uOpacity * smoothstep(8.0, 40.0, dist);
  if (a < 0.01) discard;
  vec3 col = fogged(t.rgb, dist);
  col += vec3(0.7, 0.8, 1.0) * uFlash * 0.7;
  gl_FragColor = vec4(col, a);
}`;

/** Upright sprites standing on the ground (peaks, spires, mesas) or floating (cumulus). Wrapped along the path. */
export const SPRITE_V = /* glsl */ `
attribute vec4 aP; // x, y, z, height
attribute vec2 aV; // atlas cell, aspect
uniform float uScroll;
uniform float uZMin;
uniform float uZLen;
varying vec2 vUv;
varying vec3 vW;
varying float vNear;
void main() {
  float z = mod(aP.z + uScroll - uZMin, uZLen) + uZMin;
  vec3 base = vec3(aP.x, aP.y, z);
  // face the camera around the vertical axis only, so peaks stay upright
  vec3 toCam = cameraPosition - base;
  vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));
  vec3 p = base + right * position.x * aP.w * aV.y + vec3(0.0, position.y * aP.w, 0.0);
  float cell = aV.x;
  vUv = vec2((position.x + 0.5) * 0.5 + mod(cell, 2.0) * 0.5, position.y * 0.5 + (1.0 - floor(cell / 2.0)) * 0.5);
  vW = p;
  vNear = smoothstep(uZMin, uZMin + 120.0, z) * (1.0 - smoothstep(uZMin + uZLen - 40.0, uZMin + uZLen, z));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const PROP_F = /* glsl */ `
${FOG}
uniform sampler2D uMap;
varying vec2 vUv;
varying vec3 vW;
varying float vNear;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.5) discard;
  vec3 col = fogged(t.rgb, length(cameraPosition - vW));
  col += col * uFlash * 0.6;
  gl_FragColor = vec4(col, 1.0);
}`;

export const PUFF_F = /* glsl */ `
${FOG}
uniform sampler2D uMap;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uHi;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vW;
varying float vNear;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float dist = length(cameraPosition - vW);
  float a = t.a * uOpacity * vNear * smoothstep(14.0, 60.0, dist);
  if (a < 0.02) discard;
  float l = t.r;
  vec3 col = l < 0.5 ? mix(uShade, uLit, smoothstep(0.3, 0.45, l)) : mix(uLit, uHi, smoothstep(0.85, 0.95, l));
  col = fogged(col, dist);
  col += vec3(0.7, 0.8, 1.0) * uFlash * 0.8;
  gl_FragColor = vec4(col, a);
}`;
