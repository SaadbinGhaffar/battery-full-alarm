/**
 * The jelly tank, drawn per pixel on the GPU (SkSL). One pass, no blurs and no
 * textures, so it costs the same however wildly it wobbles.
 *
 * Space: the resting jelly is a circle of radius 1 around the origin, y down.
 * `modes` deform it: the outline is 1 + Σ aₖ·cos(kθ) + bₖ·sin(kθ) for k = 2…5,
 * the way a real blob of gel rings. JellyTank runs the physics behind them.
 */

/** Half the canvas, in jelly radii. The margin is room for the wobble and glow. */
export const TANK_EXTENT = 1.32;

export const TANK_SHADER = `
uniform vec2 size;     // canvas, px
uniform float time;    // seconds
uniform float level;   // 0 to 1
uniform float tilt;    // slope of the surface
uniform float slosh;   // wave height
uniform float bubbles; // 0 to 1
uniform vec2 offset;   // how far the jelly has been pushed
uniform vec4 modesA;   // a2 b2 a3 b3
uniform vec4 modesB;   // a4 b4 a5 b5
uniform vec3 light;
uniform vec3 base;
uniform vec3 deep;

const float EXTENT = ${TANK_EXTENT.toFixed(2)};

vec2 turn(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

// Distance to a capsule that follows the rim: angle from 'at', radius 'rad'.
float arc(float angle, float q, float at, float halfLen, float rad, float thick) {
  float a = angle - at;
  a = abs(a - 6.28318 * floor(a / 6.28318 + 0.5));
  return length(vec2(max(a - halfLen, 0.0) * rad, q - rad)) - thick;
}

float surfaceAt(float x, float y0, float phase) {
  return y0 + tilt * x
    + slosh * (sin(x * 3.1 + time * 2.1 + phase) * 0.62 + sin(x * 5.3 - time * 2.9 + phase * 1.7) * 0.38);
}

vec4 main(vec2 xy) {
  float px = 2.0 * EXTENT / size.x;
  vec2 p = (xy - size * 0.5) * px - offset;
  float r = max(length(p), 0.0001);
  vec2 c1 = p / r;
  vec2 c2 = turn(c1, c1);
  vec2 c3 = turn(c2, c1);
  vec2 c4 = turn(c2, c2);
  vec2 c5 = turn(c3, c2);
  float edge = 1.0 + dot(modesA.xy, c2) + dot(modesA.zw, c3) + dot(modesB.xy, c4) + dot(modesB.zw, c5);
  // Slope of the outline: tips the reflections as the jelly wobbles.
  float bend = 2.0 * (modesA.y * c2.x - modesA.x * c2.y) + 3.0 * (modesA.w * c3.x - modesA.z * c3.y)
    + 4.0 * (modesB.y * c4.x - modesB.x * c4.y);

  float cover = clamp((edge - r) / px + 0.5, 0.0, 1.0);

  // ---- Outside: colored light falling through the jelly onto the night
  float d = max(r - edge, 0.0);
  float fade = clamp(1.0 - d / (EXTENT - 1.06), 0.0, 1.0);
  float halo = fade * fade * (0.20 + 0.16 * c1.y) * (0.45 + 0.55 * level);
  vec4 glow = vec4(base * halo, halo);
  if (cover <= 0.0) return glow;

  // ---- Inside
  float q = min(r / edge, 1.0);
  vec2 u = c1 * q;
  float h = sqrt(max(1.0 - q * q, 0.0));   // thickness towards the eye
  float rim = 1.0 - h;

  // The thick edge bends what's behind it.
  vec2 s = u * (1.0 - 0.20 * rim * rim);

  // The filling: its top is a disc seen from slightly above.
  float y0 = 1.0 - 2.0 * level;
  float w = sqrt(max(1.0 - y0 * y0, 0.0));
  float across = clamp(s.x / max(w, 0.001), -1.0, 1.0);
  float lip = 0.13 * w * sqrt(1.0 - across * across);
  float front = surfaceAt(s.x, y0, 0.0) + lip;
  float back = surfaceAt(s.x, y0, 2.4) - lip;
  float soft = px * 1.5;
  float inFill = smoothstep(-soft, soft, s.y - front);
  float inTop = smoothstep(-soft, soft, s.y - back);

  // Clear jelly above the filling
  vec3 clear = mix(vec3(0.16, 0.07, 0.30), base, 0.18 + 0.34 * rim);
  clear += light * 0.10 * smoothstep(0.35, 1.0, -u.y);
  vec3 col = clear;

  // Filling: the thicker it is, the more light it soaks up
  float depth = clamp((s.y - front) / max(1.0 - y0, 0.15), 0.0, 1.0);
  float absorb = 1.0 - exp(-2.1 * h * (0.45 + 0.9 * depth));
  vec3 fill = mix(light, base, clamp(absorb * 1.25, 0.0, 1.0));
  fill = mix(fill, deep, 0.78 * smoothstep(0.35, 1.0, absorb) * (0.25 + 0.75 * depth) * (1.0 - 0.45 * rim));
  // Light enters top left, scatters, and gathers at the far side
  float gather = clamp(dot(u, vec2(0.42, 0.91)), 0.0, 1.0);
  gather = gather * gather * (0.35 + 0.65 * rim);
  fill = mix(fill, light, gather * 0.80);
  // Slow streaks of focused light
  float streak = sin(s.x * 5.0 + time * 0.55 + sin(s.y * 4.0 - time * 0.4) * 1.5) * sin(s.y * 6.0 - s.x * 2.5 + time * 0.35);
  fill += light * 0.10 * smoothstep(-0.1, 1.0, streak) * depth;
  // Just under the skin it glows
  fill = mix(fill, light, 0.62 * exp(-8.0 * max(s.y - front, 0.0)));

  // Bubbles caught in the jelly
  for (int i = 0; i < 7; i++) {
    float f = float(i);
    float seed = fract(f * 0.618 + 0.13);
    float t = fract(time * (0.10 + 0.07 * seed) + seed * 3.7);
    float by = mix(0.80, front + 0.03, t);
    float span = sqrt(max(1.0 - by * by, 0.0)) * 0.68;
    vec2 at = vec2((fract(f * 0.381 + 0.2) * 2.0 - 1.0) * span + 0.03 * sin(time * 2.0 + f * 2.1), by);
    float size = (0.022 + 0.030 * seed) * (0.6 + 0.4 * t);
    vec2 e = (s - at) / size;
    float l = length(e);
    float on = bubbles * smoothstep(0.08, 0.30, level) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.92, t);
    float ball = clamp((1.0 - l) * size / px + 0.5, 0.0, 1.0);
    fill += on * ball * (light * (0.10 + 0.38 * l * l) + vec3(0.9) * smoothstep(0.42, 0.18, length(e - vec2(-0.35, -0.38))));
  }

  float nearer = clamp((s.y - back) / max(front - back, 0.001), 0.0, 1.0);
  vec3 top = mix(mix(base, light, 0.45), mix(light, vec3(1.0), 0.35), nearer * nearer);
  col = mix(col, top, inTop * 0.92);
  col = mix(col, fill, inFill);

  // ---- Skin: the same for the whole jelly
  // Saturated edge, then a thin line of light around it
  col = mix(col, deep, 0.70 * smoothstep(0.78, 0.98, q) * (0.62 - 0.38 * c1.y));
  float lit = 0.20 + 0.60 * max(dot(c1, vec2(0.45, 0.89)), 0.0) + 0.25 * max(-c1.y, 0.0);
  col = mix(col, light, lit * smoothstep(0.925, 0.965, q) * smoothstep(1.02, 0.975, q));

  // Wet reflections, sliding along as the skin bends
  float angle = atan(c1.y, c1.x) - bend * 0.8;
  float sheen = smoothstep(0.95, 0.1, length((u - vec2(-0.24, -0.44)) * vec2(0.95, 1.5)));
  col += vec3(1.0) * 0.13 * sheen * sheen;
  float window = arc(angle, q, -2.42, 0.33, 0.80, 0.060);
  float dot1 = arc(angle, q, -1.80, 0.05, 0.815, 0.045);
  float gleam = smoothstep(0.022, -0.022, min(window, dot1));
  col = mix(col, vec3(1.0), gleam * 0.88);
  float bounce = smoothstep(0.035, -0.035, arc(angle, q, 0.72, 0.30, 0.84, 0.022));
  col = mix(col, light + vec3(0.25), bounce * 0.50);

  float solid = mix(0.72 + 0.28 * rim, 1.0, max(max(inFill, inTop), gleam));
  vec4 body = vec4(clamp(col, 0.0, 1.0) * solid, solid);
  return mix(glow, body, cover);
}
`;
