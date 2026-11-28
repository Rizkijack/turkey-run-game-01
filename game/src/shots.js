// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world for a fixed time or distance, steered by a
// simple autopilot (jump the ground obstacles, slide under the swinging knife),
// so the frame is what a real game looks like and the same seed always gives the
// same frame. The end scene's pilot reacts late and never slides, so it is
// caught out the way a hurried player is.

import { STEP, TURKEY_X } from './config.js';
import { EVENT_OVER, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const KITCHEN_DISTANCE = 680;
const END_LIMIT_SECONDS = 600;

/** The play pilot jumps this far ahead, in seconds of run, before an obstacle. */
const JUMP_AHEAD = 0.3;
const JUMP_AHEAD_OVEN = 0.28;
/** The end pilot reacts this much later, so it clips things. */
const LAZY_FACTOR = 0.5;
/** How close the knife frame must be before the pilot slides under its blade. */
const SLIDE_RANGE = 260;

/** The pilot's move this step: jump the ground things, slide under the knife. */
function autopilot(state, lazy) {
  const t = state.turkey;
  let nearest = null;
  let nearestDist = Infinity;
  for (const ob of state.obstacles) {
    if (ob.done) continue;
    const d = ob.x - (TURKEY_X + 84);
    if (d < -20) continue;
    if (d < nearestDist) {
      nearestDist = d;
      nearest = ob;
    }
  }
  if (!nearest) return { jump: false, slide: false };
  if (nearest.kind === KIND_KNIFE) {
    if (lazy) return { jump: false, slide: false };
    const bladeLeft = nearest.bladeX - 45;
    const bladeRight = nearest.bladeX + 45;
    const overTurkey = bladeRight > TURKEY_X && bladeLeft < TURKEY_X + 84;
    const closing = nearest.bladeX > TURKEY_X - 160 && nearest.bladeX < TURKEY_X + 260;
    if (nearestDist < SLIDE_RANGE && (overTurkey || closing)) return { jump: false, slide: true };
    return { jump: false, slide: false };
  }
  const ahead = (nearest.kind === 'oven' ? JUMP_AHEAD_OVEN : JUMP_AHEAD) * state.speed;
  if (nearestDist < ahead * (lazy ? LAZY_FACTOR : 1) && t.y === 0) {
    return { jump: true, slide: false };
  }
  return { jump: false, slide: false };
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, slide: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    for (let index = 0; index < 150 / STEP; index += 1) {
      // The kitchen shot: the turkey mid-jump over the glowing oven.
      if (state.distance >= KITCHEN_DISTANCE && kitchenFrame(state)) break;
      if (world.step(STEP, autopilot(state, false), false) & EVENT_OVER) break;
    }
    state.turkey.invuln = 0;
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(state, true), false) & EVENT_OVER) break;
    }
    state.turkey.invuln = 0;
    return { screen: SCREEN_OVER, best: state.score };
  }
  for (let index = 0; index < 40 / STEP; index += 1) {
    if (state.time > 12 && actionFrame(state)) break;
    if (world.step(STEP, autopilot(state, false), false) & EVENT_OVER) break;
  }
  state.turkey.invuln = 0;
  const over = state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}

/**
 * True when the turkey is mid-jump or mid-slide with an obstacle just ahead:
 * a frame with action in it. `kinds` narrows it to those obstacles.
 */
function actionFrame(state, kinds) {
  const t = state.turkey;
  if (!(t.y > 40 || t.sliding)) return false;
  for (const ob of state.obstacles) {
    if (ob.done) continue;
    if (kinds && !kinds.includes(ob.kind)) continue;
    const d = ob.x - (TURKEY_X + 96);
    if (d > 100 && d < 350) return true;
  }
  return false;
}

/** The kitchen frame: the turkey mid-jump over the oven. */
function kitchenFrame(state) {
  const t = state.turkey;
  if (t.y <= 40) return false;
  for (const ob of state.obstacles) {
    if (ob.done || ob.kind !== 'oven') continue;
    const d = ob.x - (TURKEY_X + 96);
    if (d > 100 && d < 350) return true;
  }
  return false;
}
