/**
 * Soft-body physics for the jelly tank. Runs on the UI thread, every frame.
 *
 * Instead of simulating points and springs, it simulates how a blob of gel
 * rings: the outline is a sum of waves around the rim (modes 2 to 5), each a
 * damped oscillator. Low modes are slow and wide, high ones quick and short
 * lived, so one poke turns into the uneven, fading wobble of real jelly.
 */

const TAU = 2 * Math.PI;

// [waves around the rim, wobbles per second, damping, how strongly a poke hits it]
const MODES = [
  [2, 2.5, 0.1, 0.062],
  [3, 3.9, 0.115, 0.04],
  [4, 5.6, 0.13, 0.026],
  [5, 7.4, 0.15, 0.017],
];
const MAX_STEP = 1 / 240; // seconds; keeps the stiff modes stable
const MAX_FRAME = 1 / 20; // after a stall, don't try to catch up

/** Below this much motion the jelly counts as resting. */
export const RESTING = 0.2;

export function createTankState(level) {
  return {
    time: 0,
    resting: false,
    pending: 0, // seconds since the last drawn frame
    a: [0, 0, 0, 0],
    b: [0, 0, 0, 0],
    va: [0, 0, 0, 0],
    vb: [0, 0, 0, 0],
    x: 0, // the whole jelly, pushed aside
    y: 0,
    vx: 0,
    vy: 0,
    level,
    vLevel: 0,
    tilt: 0,
    vTilt: 0,
    slosh: 0.012,
    gx: 0, // last accelerometer reading, to notice shakes
    gy: 0,
    nextKick: 0,
  };
}

/** Hit the rim at (x, y), in jelly radii from the center. Pushes inwards. */
export function poke(s, x, y, strength) {
  'worklet';
  const angle = Math.atan2(y, x);
  for (let i = 0; i < 4; i += 1) {
    const [k, hz, , gain] = MODES[i];
    const v = strength * gain * hz * TAU;
    s.va[i] -= v * Math.cos(k * angle);
    s.vb[i] -= v * Math.sin(k * angle);
  }
  s.vx -= Math.cos(angle) * strength * 0.55;
  s.vy -= Math.sin(angle) * strength * 0.55;
  s.vTilt -= Math.cos(angle) * strength * 1.3;
  s.slosh = Math.min(0.07, s.slosh + 0.03 * strength);
}

/**
 * Advance by `dt` seconds. `input`: level (0 to 1), finger ({ x, y } or null),
 * gravity ({ x, y } in m/s², or null), calm (0 to 1, resting motion), alarm.
 * Returns how much is moving.
 */
export function step(s, dt, input) {
  'worklet';
  const { level, finger, gravity, calm, alarm } = input;
  let left = Math.min(dt, MAX_FRAME);
  s.time += left;

  // The alarm hits the jelly from alternating sides.
  if (alarm && s.time >= s.nextKick) {
    const side = Math.round(s.time / 0.42) % 2 === 0 ? 1 : -1;
    poke(s, side, -0.35, 1.5);
    s.nextKick = s.time + 0.42;
  }

  // Tilting the phone tips the filling; shaking it shakes the jelly.
  let lean = 0;
  if (gravity) {
    lean = Math.max(-0.42, Math.min(0.42, gravity.x * 0.06));
    const jx = gravity.x - s.gx;
    const jy = gravity.y - s.gy;
    if ((s.gx !== 0 || s.gy !== 0) && Math.abs(jx) + Math.abs(jy) > 1.6) {
      const force = Math.min(1, Math.hypot(jx, jy) * 0.09);
      poke(s, jx, -jy, force);
    }
    s.gx = gravity.x;
    s.gy = gravity.y;
  }

  // A resting finger keeps a dent under it.
  const pressed = finger ? 1 : 0;
  const pressAngle = finger ? Math.atan2(finger.y, finger.x) : 0;
  const pressDepth = finger ? Math.min(1, 0.45 + 0.55 * Math.hypot(finger.x, finger.y)) : 0;

  while (left > 0) {
    const h = Math.min(left, MAX_STEP);
    left -= h;
    for (let i = 0; i < 4; i += 1) {
      const [k, hz, damping, gain] = MODES[i];
      const w = hz * TAU;
      // Breathing: each mode drifts a little around its rest shape.
      const idleA = calm * gain * 0.2 * Math.sin(s.time * (0.9 + i * 0.35) + i * 1.9);
      const idleB = calm * gain * 0.2 * Math.cos(s.time * (0.7 + i * 0.28) + i * 2.7);
      const restA = idleA - pressed * pressDepth * gain * 1.25 * Math.cos(k * pressAngle);
      const restB = idleB - pressed * pressDepth * gain * 1.25 * Math.sin(k * pressAngle);
      s.va[i] += (w * w * (restA - s.a[i]) - 2 * damping * w * s.va[i]) * h;
      s.vb[i] += (w * w * (restB - s.b[i]) - 2 * damping * w * s.vb[i]) * h;
      s.a[i] += s.va[i] * h;
      s.b[i] += s.vb[i] * h;
    }
    // Sideways: a 2.1 Hz spring back to the middle
    const restX = finger ? -finger.x * 0.03 : 0;
    const restY = finger ? -finger.y * 0.03 : 0;
    s.vx += (174 * (restX - s.x) - 4.2 * s.vx) * h;
    s.vy += (174 * (restY - s.y) - 4.2 * s.vy) * h;
    s.x += s.vx * h;
    s.y += s.vy * h;
    // The filling: level rises with a soft overshoot, the surface rocks
    s.vLevel += (34 * (level - s.level) - 5.2 * s.vLevel) * h;
    s.level += s.vLevel * h;
    s.vTilt += (60 * (lean - s.tilt) - 2.4 * s.vTilt) * h;
    s.tilt += s.vTilt * h;
  }

  // Keep hard shaking inside the canvas.
  for (let i = 0; i < 4; i += 1) {
    const max = MODES[i][3] * 1.7;
    s.a[i] = Math.max(-max, Math.min(max, s.a[i]));
    s.b[i] = Math.max(-max, Math.min(max, s.b[i]));
  }
  s.x = Math.max(-0.07, Math.min(0.07, s.x));
  s.y = Math.max(-0.07, Math.min(0.07, s.y));
  s.tilt = Math.max(-0.5, Math.min(0.5, s.tilt));
  s.slosh += (0.012 - s.slosh) * Math.min(1, dt * 1.1);

  let motion = Math.abs(s.vLevel) + Math.abs(s.vTilt) * 0.3 + Math.abs(s.vx) + Math.abs(s.vy);
  for (let i = 0; i < 4; i += 1) motion += Math.abs(s.va[i]) + Math.abs(s.vb[i]);
  return motion;
}
