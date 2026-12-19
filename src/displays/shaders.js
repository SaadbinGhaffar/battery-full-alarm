/**
 * The scenes behind the charging displays, drawn per pixel on the GPU (SkSL).
 * Each one shows the battery level in its own way, so it reads at a glance.
 *
 * Shared space: x runs from -0.5 to 0.5 across the screen, y grows downwards
 * with 0 in the middle. `tap` is the last touch: x, y and seconds since.
 */
const COMMON = `
uniform vec2 size;
uniform float time;    // seconds
uniform float level;   // 0 to 1
uniform float power;   // 1 while charging, else 0
uniform vec3 tap;
uniform vec3 light;
uniform vec3 base;
uniform vec3 deep;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.x, p.y, p.x) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  return 0.55 * noise(p) + 0.28 * noise(p * 2.03 + 7.1) + 0.17 * noise(p * 4.1 + 3.7);
}
mat2 spin(float a) { float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }

// Twinkling stars on a jittered grid; 'cells' sets how many.
float stars(vec2 p, float cells, float amount) {
  vec2 g = p * cells;
  vec2 i = floor(g);
  float pick = hash(i + 11.0);
  if (pick > amount) return 0.0;
  vec2 at = vec2(hash(i + 3.0), hash(i + 5.0)) * 0.7 + 0.15;
  float d = length(g - i - at);
  float glint = 0.55 + 0.45 * sin(time * (0.6 + 1.8 * hash(i)) + 40.0 * pick);
  return glint * (0.35 + 0.65 * hash(i + 9.0)) * smoothstep(0.13, 0.0, d);
}
// A ring spreading from the last touch
float ripple(vec2 p) {
  float r = length(p - tap.xy) - tap.z * 0.55;
  return exp(-r * r * 900.0) * exp(-tap.z * 2.2) * step(0.0, tap.z);
}
// Filmic curve: bright things glow instead of clipping
vec3 tone(vec3 c) { return 1.0 - exp(-c * 1.35); }
// Fine grain hides the steps in dark gradients
vec4 finish(vec3 c, vec2 xy) { return vec4(clamp(c + (hash(xy) - 0.5) / 160.0, 0.0, 1.0), 1.0); }
`;

/** Northern lights over a mountain lake. They climb as the battery fills. */
export const AURORA = `${COMMON}
float ridge(float x, float seed, float rough) {
  return 0.6 * noise(vec2(x * 3.0 + seed, seed)) + 0.28 * noise(vec2(x * 8.0 + seed, 4.0)) + rough * noise(vec2(x * 26.0, seed));
}
vec3 sky(vec2 p) {
  vec3 c = mix(vec3(0.010, 0.016, 0.055), vec3(0.018, 0.085, 0.125), smoothstep(-1.0, 0.45, p.y));
  c += vec3(0.85, 0.92, 1.0) * (stars(p, 26.0, 0.16) + 0.6 * stars(p + 3.3, 48.0, 0.10)) * smoothstep(0.35, -0.2, p.y);
  float reach = 0.22 + 0.62 * level;
  float live = 0.75 + 0.25 * power;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float drift = time * (0.045 + 0.02 * f) * live;
    float fold = p.x * (1.5 + 0.5 * f) + f * 2.7;
    float foot = 0.13 - 0.13 * f + 0.17 * (noise(vec2(fold + drift * 2.0, drift + f)) - 0.5) * 2.0 + 0.05 * sin(fold * 3.0 + time * 0.23);
    float up = foot - p.y;
    float ray = noise(vec2((p.x + 0.22 * noise(vec2(p.x * 4.0, drift * 3.0))) * 22.0 + f * 9.0, drift * 5.0));
    float fine = noise(vec2(p.x * 70.0 + f * 5.0, time * 0.5));
    float tall = reach * (0.55 + 0.75 * ray);
    float glow = smoothstep(-0.035, 0.03, up) * exp(-max(up, 0.0) / (tall * 0.36));
    glow *= (0.35 + 0.65 * ray) * (0.75 + 0.25 * fine) * (1.0 - 0.22 * f);
    float h = clamp(up / tall, 0.0, 1.0);
    vec3 tint = mix(vec3(0.10, 1.0, 0.52), vec3(0.08, 0.62, 0.95), smoothstep(0.08, 0.55, h));
    tint = mix(tint, vec3(0.72, 0.22, 0.95), smoothstep(0.35, 1.0, h));
    c += tint * glow * (0.72 + 0.5 * level);
  }
  c += vec3(0.25, 1.0, 0.7) * ripple(p) * 0.6;
  return c;
}
vec4 main(vec2 xy) {
  vec2 p = (xy - size * 0.5) / size.x;
  float shore = 0.56;
  vec2 q = p;
  float wet = step(shore, p.y);
  if (wet > 0.5) {
    float away = p.y - shore;
    q.y = shore - away * 1.25;
    q.x += (noise(vec2(p.x * 9.0, away * 60.0 - time * 0.7)) - 0.5) * 0.06 * (0.25 + away * 2.2);
  }
  vec3 c = sky(q);
  float far = shore - 0.02 - 0.24 * ridge(q.x, 2.3, 0.05);
  float near = shore + 0.02 - 0.15 * ridge(q.x * 1.3 + 5.0, 8.1, 0.11);
  float px = 1.5 / size.x;
  c = mix(c, vec3(0.012, 0.045, 0.075), smoothstep(far - px, far + px, q.y));
  c = mix(c, vec3(0.004, 0.014, 0.028), smoothstep(near - px, near + px, q.y));
  if (wet > 0.5) {
    c *= 0.62 - 0.35 * smoothstep(shore, 1.1, p.y);
    c += vec3(0.05, 0.22, 0.2) * exp(-(p.y - shore) * 55.0);
  }
  return finish(tone(c), xy);
}`;

/** A moon over the sea. Its phase is the battery: full moon, full charge. */
export const MOONRISE = `${COMMON}
const float HORIZON = 0.40;
vec4 main(vec2 xy) {
  vec2 p = (xy - size * 0.5) / size.x;
  vec2 at = vec2(0.0, -0.30);
  float R = 0.29;
  vec2 m = (p - at) / R;
  float r = length(m);
  float a = 3.14159 * (1.0 - level);
  vec3 sun = vec3(sin(a), -0.10, cos(a));

  vec3 c = mix(vec3(0.016, 0.020, 0.075), vec3(0.16, 0.10, 0.27), smoothstep(-1.0, HORIZON, p.y));
  c = mix(c, vec3(0.42, 0.20, 0.34), 0.55 * smoothstep(0.05, HORIZON, p.y));
  c += vec3(0.95, 0.93, 1.0) * (stars(p, 24.0, 0.17) + 0.5 * stars(p + 7.7, 46.0, 0.10)) * smoothstep(0.25, -0.35, p.y) * smoothstep(1.0, 1.35, r);
  float shine = 0.12 + 0.88 * level;
  c += vec3(1.0, 0.82, 0.62) * shine * (0.30 * exp(-max(r - 1.0, 0.0) * 2.6) + 0.14 * exp(-max(r - 1.0, 0.0) * 0.9));

  float px = 1.5 / (size.x * R);
  float disc = smoothstep(1.0 + px, 1.0 - px, r);
  if (disc > 0.0) {
    float z = sqrt(max(1.0 - r * r, 0.0));
    vec2 s = m / (0.62 + 0.38 * z);
    float seas = smoothstep(0.42, 0.66, fbm(s * 1.7 + 4.2));
    float grit = fbm(s * 7.0 + 1.3);
    vec3 rock = mix(vec3(1.0, 0.93, 0.80), vec3(0.64, 0.57, 0.60), seas * 0.75);
    rock *= 0.80 + 0.34 * grit;
    for (int i = 0; i < 9; i++) {
      float f = float(i);
      vec2 hole = vec2(hash(vec2(f, 2.9)), hash(vec2(f, 7.7))) * 1.6 - 0.8;
      float w = 0.035 + 0.075 * hash(vec2(f, 3.3));
      vec2 e = (s - hole) / w;
      float d = length(e);
      rock *= 1.0 - 0.13 * smoothstep(1.1, 0.3, d);
      rock *= 1.0 + 0.16 * smoothstep(0.45, 0.0, abs(d - 1.0)) * clamp(-e.x * sun.x - e.y * 0.3, -0.6, 1.0);
    }
    float lit = smoothstep(-0.06, 0.16, dot(vec3(m, z), sun));
    vec3 moon = rock * (lit * (0.72 + 0.28 * z) * 1.5 + vec3(0.030, 0.034, 0.065));
    c = mix(c, moon, disc);
  }

  // Thin clouds crossing in front
  float cloud = fbm(vec2(p.x * 2.4 - time * 0.020, p.y * 9.0)) * smoothstep(-0.36, -0.06, p.y) * smoothstep(HORIZON, 0.1, p.y);
  cloud = smoothstep(0.44, 0.78, cloud);
  c = mix(c, vec3(0.36, 0.25, 0.42) + vec3(1.0, 0.8, 0.6) * 0.42 * shine * exp(-r * 0.9), cloud * 0.72);

  // The sea, with the moon's path glittering on it
  if (p.y > HORIZON) {
    float away = p.y - HORIZON;
    float depth = 1.0 / (away + 0.045);
    vec2 w = vec2(p.x * depth * 1.2, depth * 2.6 + time * 0.22 * (0.6 + 0.4 * power));
    float swell = noise(w * vec2(1.0, 2.2)) * 0.6 + noise(w * vec2(2.6, 5.0) + 3.0) * 0.4;
    vec3 sea = mix(vec3(0.30, 0.16, 0.30), vec3(0.018, 0.022, 0.075), smoothstep(0.0, 0.34, away));
    sea += vec3(0.10, 0.08, 0.18) * (swell - 0.5) * exp(-away * 2.0);
    float path = exp(-pow(abs(p.x) / (0.07 + away * 0.34), 2.0));
    float spark = smoothstep(0.50, 0.80, swell + 0.10 * noise(w * 9.0));
    sea += vec3(1.0, 0.80, 0.56) * shine * path * (0.10 + 1.35 * spark) * exp(-away * 1.1);
    sea += vec3(1.0, 0.85, 0.7) * ripple(p) * 0.5;
    c = mix(c, sea, smoothstep(0.0, 0.004, away));
  }
  return finish(tone(c * 1.12), xy);
}`;

/** An energy core. The ring fills up, and sparks run along it while charging. */
export const REACTOR = `${COMMON}
const float TAU = 6.28318;
float band(float r, float at, float w, float px) { return smoothstep(w + px, w - px, abs(r - at)); }
vec4 main(vec2 xy) {
  vec2 p = (xy - size * 0.5) / size.x;
  p.y += 0.10;
  float px = 1.2 / size.x;
  float r = length(p);
  float turn = fract(atan(p.x, -p.y) / TAU + 1.0);  // 0 at the top, clockwise
  float beat = 0.5 + 0.5 * sin(time * 1.7);
  vec3 c = mix(vec3(0.010, 0.010, 0.026), deep * 0.16, exp(-r * 2.6));

  // Faint hexagon floor
  vec2 h = p * 15.0;
  vec2 cell = vec2(1.0, 1.732);
  vec2 ha = mod(h, cell) - cell * 0.5;
  vec2 hb = mod(h - cell * 0.5, cell) - cell * 0.5;
  vec2 hx = dot(ha, ha) < dot(hb, hb) ? ha : hb;
  hx = abs(hx);
  float edge = 0.5 - max(dot(hx, vec2(0.5, 0.866)), hx.x);
  float pulse = exp(-pow((r - fract(time * 0.22) * 1.5) * 6.0, 2.0)) * power;
  c += base * smoothstep(0.045, 0.0, edge) * (0.035 + 0.22 * pulse) * exp(-r * 0.9);

  // Plasma held inside the ring
  vec2 q = spin(time * 0.16 + r * 5.0) * p;
  float heat = fbm(q * 9.0 + vec2(time * 0.22, -time * 0.16));
  float shell = smoothstep(0.17, 0.265, r) * smoothstep(0.300, 0.285, r);
  c += mix(deep, light, smoothstep(0.35, 0.75, heat)) * shell * smoothstep(0.28, 0.80, heat) * (0.7 + 0.5 * level);
  c += base * 0.22 * exp(-abs(r - 0.29) * 22.0) * (0.75 + 0.25 * beat);

  // The level ring: a dark groove, then light up to the level
  float groove = band(r, 0.335, 0.021, px);
  c = mix(c, vec3(0.030, 0.026, 0.060), groove);
  float end = level * TAU;
  vec2 tip = vec2(sin(end), -cos(end)) * 0.335;
  float dt = length(p - tip);
  float d0 = length(p - vec2(0.0, -0.335));
  // Distance to the lit arc and the place along it; past the ends, to the end itself
  float on = step(turn, level);
  float off = mix(min(dt, d0), abs(r - 0.335), on);
  float along = mix(step(dt, d0), turn / max(level, 0.01), on);
  vec3 ring = mix(deep, base, smoothstep(0.0, 0.5, along));
  ring = mix(ring, light, smoothstep(0.55, 1.0, along));
  float lit = step(0.001, level);
  c = mix(c, ring * (1.06 + 0.62 * max(1.0 - off / 0.017, 0.0)), smoothstep(0.017 + px, 0.017 - px, off) * lit);
  c += ring * lit * 0.38 * exp(-off * 30.0);
  c += light * (1.1 * exp(-dt * 46.0) + 0.28 * exp(-dt * 13.0)) * lit; // the glowing tip
  // Sparks running to the tip
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float t = fract(time * 0.17 + f * 0.25);
    float at = t * t * level * TAU;
    float d = length(p - vec2(sin(at), -cos(at)) * 0.335);
    c += light * power * 0.9 * exp(-d * 95.0) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.9, t);
  }

  // Dial marks and turning brackets
  float marks = abs(fract(turn * 60.0 + 0.5) - 0.5) / 60.0 * TAU * r;
  float major = step(abs(fract(turn * 12.0 + 0.5) - 0.5), 0.1);
  float tick = smoothstep(0.0022 + px, 0.0022 - px, marks) * band(r, 0.392 + 0.004 * major, 0.008 + 0.005 * major, px);
  c += mix(vec3(0.16, 0.14, 0.26), base, step(turn, level)) * tick * (0.8 + 0.6 * major);
  float s1 = fract(turn + time * 0.020);
  float s2 = fract(turn - time * 0.034);
  c += base * 0.75 * band(r, 0.440, 0.0028, px) * step(0.55, fract(s1 * 3.0));
  c += light * 0.50 * band(r, 0.458, 0.0016, px) * step(0.80, fract(s2 * 2.0));
  c += deep * 0.90 * band(r, 0.232, 0.0016, px) * step(0.30, fract(s2 * 8.0));
  c += light * ripple(p) * 0.7;
  return finish(tone(c), xy);
}`;

/** A spiral galaxy that grows outwards as the battery fills. */
export const GALAXY = `${COMMON}
vec4 main(vec2 xy) {
  vec2 p = (xy - size * 0.5) / size.x;
  vec3 c = mix(vec3(0.010, 0.008, 0.030), vec3(0.030, 0.012, 0.060), fbm(p * 2.2 + 3.0));
  float mist = fbm(p * 1.7 + vec2(time * 0.006, 1.0));
  c += vec3(0.16, 0.05, 0.26) * smoothstep(0.45, 0.85, mist) * 0.55;
  c += vec3(0.92, 0.94, 1.0) * (stars(p, 22.0, 0.22) + 0.6 * stars(p + 5.1, 42.0, 0.16) + 0.35 * stars(p + 1.9, 80.0, 0.12));

  // Lay the disc back, then turn it
  vec2 g = spin(-0.42) * (p - vec2(0.0, -0.22));
  g.y *= 1.75;
  float r = length(g);
  float reach = 0.22 + 0.62 * level;
  float a = atan(g.y, g.x);
  float twist = a + 3.4 * log(r + 0.035) - time * 0.055 * (0.7 + 0.5 * power);
  vec2 disc = spin(-time * 0.055) * g;
  float dust = fbm(disc * 11.0);
  float arms = 0.5 + 0.5 * cos(2.0 * twist + 1.5 * (dust - 0.5));
  arms = pow(arms, 2.2) + 0.30 * pow(0.5 + 0.5 * cos(4.0 * twist + 1.0), 4.0);
  float body = exp(-r / (reach * 0.42)) * smoothstep(reach * 1.18, reach * 0.35, r);
  vec3 warm = vec3(1.0, 0.72, 0.42);
  vec3 cool = vec3(0.38, 0.52, 1.0);
  vec3 pink = vec3(1.0, 0.32, 0.62);
  vec3 tint = mix(warm, mix(cool, pink, smoothstep(0.42, 0.68, dust)), smoothstep(0.03, 0.26, r));
  c += tint * arms * body * (0.55 + 1.2 * dust) * 2.1;
  // Dark lanes along the inside of the arms
  c *= 1.0 - 0.42 * smoothstep(0.55, 0.95, 0.5 + 0.5 * cos(2.0 * twist + 1.1)) * smoothstep(0.50, 0.30, dust) * smoothstep(reach, 0.06, r);
  // Suns inside the arms
  float suns = stars(disc * 1.0, 46.0, 0.55) + 0.8 * stars(disc + 2.7, 74.0, 0.5);
  c += mix(vec3(1.0), tint, 0.35) * suns * (0.25 + arms) * smoothstep(reach * 1.1, reach * 0.4, r) * 1.1;
  // The core
  c += vec3(1.0, 0.86, 0.62) * (1.5 * exp(-r * 26.0) + 0.45 * exp(-r * 9.0)) * (0.6 + 0.5 * level);

  // Now and then, a shooting star
  float turn = floor(time / 7.0);
  float t = fract(time / 7.0) * 7.0;
  vec2 from = vec2(hash(vec2(turn, 2.0)) - 0.7, -0.95 + 0.5 * hash(vec2(turn, 8.0)));
  vec2 dir = normalize(vec2(1.0, 0.42));
  vec2 rel = p - from - dir * t * 1.1;
  float along = dot(rel, dir);
  float aside = abs(dot(rel, vec2(-dir.y, dir.x)));
  c += vec3(0.9, 0.95, 1.0) * exp(-aside * 420.0) * smoothstep(-0.26, 0.0, along) * step(along, 0.0) * smoothstep(1.0, 0.5, t);
  c += vec3(0.6, 0.6, 1.0) * ripple(p) * 0.5;
  return finish(tone(c), xy);
}`;

/** The filling of the big clock digits: glowing liquid, up to the level. */
export const LIQUID = `${COMMON}
uniform vec2 span;  // top and bottom of the digits, px
vec4 main(vec2 xy) {
  vec2 p = (xy - size * 0.5) / size.x;
  float y = (xy.y - span.x) / (span.y - span.x);   // 0 at the top of the digits
  float top = 1.0 - level;
  float wave = 0.011 * sin(p.x * 11.0 + time * 1.5) + 0.007 * sin(p.x * 23.0 - time * 2.1);
  float back = top - 0.020 + 0.010 * sin(p.x * 13.0 - time * 1.2 + 2.0);
  float d = y - top - wave - 0.05 * ripple(p);
  float soft = 1.5 / (span.y - span.x);
  float full = smoothstep(-soft, soft, d);
  vec3 empty = mix(vec3(0.050, 0.040, 0.095), base * 0.16, smoothstep(0.35, 0.0, abs(d)));
  vec3 behind = mix(empty, deep * 0.75, smoothstep(-soft, soft, y - back));
  float depth = clamp(d / max(level, 0.12), 0.0, 1.0);
  vec3 fill = mix(light, base, smoothstep(0.0, 0.30, depth));
  fill = mix(fill, deep, smoothstep(0.35, 1.0, depth) * 0.85);
  float flow = fbm(vec2(p.x * 3.4 + time * 0.08, y * 4.2 - time * 0.12 * (0.5 + power)));
  fill = mix(fill, light, 0.42 * smoothstep(0.40, 0.95, flow) * (1.0 - 0.45 * depth));
  fill = mix(fill, light + 0.15, 0.75 * exp(-max(d, 0.0) * 70.0));
  for (int i = 0; i < 12; i++) {
    float f = float(i);
    float t = fract(time * (0.045 + 0.045 * hash(vec2(f, 4.0))) + hash(vec2(f, 1.0)));
    vec2 at = vec2((hash(vec2(f, 9.0)) - 0.5) * 0.86 + 0.012 * sin(time * 1.4 + f), mix(1.02, top + 0.01, t));
    vec2 e = vec2(p.x - at.x, (y - at.y) * (span.y - span.x) / size.x);
    float w = 0.006 + 0.009 * hash(vec2(f, 5.0));
    float l = length(e) / w;
    fill += power * light * (0.16 + 0.45 * l * l) * smoothstep(1.08, 0.92, l) * smoothstep(1.0, 0.94, t);
  }
  return finish(mix(behind, fill, full), xy);
}`;
