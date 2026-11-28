// Gobble Run — the simulation: the turkey, the farmer on its tail, the obstacles,
// the pickups and the stages from the farmyard to the kitchen. Pure logic, no
// drawing: render.js paints whatever is in state. Fixed 1/60 s steps.

import {
  CORN,
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  LIVES,
  PLAYER,
  PX_PER_METRE,
  SPAWN,
  SPEED,
  STAGES,
  TURKEY_X,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_STAGE = 4;
export const EVENT_ESCAPED = 8;

export const KIND_FENCE = 'fence';
export const KIND_HAY = 'hay';
export const KIND_OVEN = 'oven';
export const KIND_POT = 'pot';
export const KIND_KNIFE = 'knife';

export const PICK_CORN = 'corn';
export const PICK_GOLD = 'gold';
export const PICK_FEATHER = 'feather';

/** How far ahead of the turkey an obstacle spawns, in pixels. */
const SPAWN_X = FIELD.width + 80;
/** The knife's blade hangs at head height: it hits a standing turkey, never a sliding one. */
const KNIFE_Y = 528;
const KNIFE_HEIGHT = 44;
const KNIFE_WIDTH = 90;

function freshState() {
  return {
    time: 0,
    distancePx: 0,
    distance: 0,
    score: 0,
    bonus: 0,
    lives: LIVES,
    speed: SPEED.start,
    stageIndex: 0,
    turkey: { y: 0, vy: 0, sliding: false, slideT: 0, invuln: 0, shield: false, runPhase: 0 },
    farmerGap: FARMER.startGap,
    obstacles: [],
    pickups: [],
    particles: [],
    floats: [],
    banner: null,
    shake: 0,
    flash: 0,
    over: null,
    spawnT: 0.8,
    leafT: 0,
    dustT: 0,
    featherT: 18,
    lastKind: null,
    sinceHit: 99,
  };
}

export function createWorld(seed) {
  let random = createRandom(seed);
  const state = freshState();

  function stageFor(distance) {
    for (let i = STAGES.length - 1; i >= 0; i -= 1) {
      if (distance >= STAGES[i].from) return i;
    }
    return 0;
  }

  function pickKind(stageIndex) {
    const roll = random();
    if (stageIndex === 0) {
      if (roll < 0.4) return KIND_FENCE;
      if (roll < 0.7) return KIND_HAY;
      return 'cornRow';
    }
    if (stageIndex === 1) {
      if (roll < 0.25) return KIND_FENCE;
      if (roll < 0.5) return KIND_HAY;
      if (roll < 0.75) return KIND_KNIFE;
      return 'cornRow';
    }
    if (roll < 0.25) return KIND_OVEN;
    if (roll < 0.45) return KIND_POT;
    if (roll < 0.75) return KIND_KNIFE;
    if (roll < 0.85) return KIND_FENCE;
    return 'cornRow';
  }

  function obstacleFor(kind, x) {
    if (kind === KIND_FENCE) return { kind, x, w: 90, h: 56, done: false };
    if (kind === KIND_HAY) return { kind, x, w: 120, h: 82, done: false };
    if (kind === KIND_OVEN) return { kind, x, w: 150, h: 132, done: false, emberT: 0 };
    if (kind === KIND_POT) return { kind, x, w: 95, h: 72, done: false, steamT: random() };
    // A carving knife on a swinging frame: the blade sweeps at head height.
    return { kind, x, w: 150, h: 120, done: false, phase: random() * Math.PI * 2, bladeX: x };
  }

  function spawnCornRow(x) {
    // Corn in a little arc over the next fence, or low on the ground.
    const high = random() < 0.5;
    const count = 3 + Math.floor(random() * 2);
    for (let i = 0; i < count; i += 1) {
      const cx = x + i * 46;
      const cy = high ? 110 + Math.sin((i / (count - 1)) * Math.PI) * -30 : 0;
      state.pickups.push({
        kind: random() < 0.12 ? PICK_GOLD : PICK_CORN,
        x: cx,
        y: Math.max(0, cy),
        taken: false,
        bob: random() * Math.PI * 2,
      });
    }
  }

  function spawn() {
    // Keep every jump possible: never spawn into the landing zone of the last obstacle.
    let rightmost = -Infinity;
    for (const ob of state.obstacles) rightmost = Math.max(rightmost, ob.x + ob.w);
    if (SPAWN_X - rightmost < state.speed * 0.85 + 120) {
      state.spawnT = 0.25;
      return;
    }
    const kind = pickKind(state.stageIndex);
    // Never put a knife right behind an oven (or the reverse): each needs its own move.
    if (
      (kind === KIND_KNIFE && state.lastKind === KIND_OVEN) ||
      (kind === KIND_OVEN && state.lastKind === KIND_KNIFE)
    ) {
      state.spawnT = 0.3;
      return;
    }
    state.lastKind = kind;
    if (kind === 'cornRow') {
      spawnCornRow(SPAWN_X);
      return;
    }
    state.obstacles.push(obstacleFor(kind, SPAWN_X + random() * 120));
  }

  function addParticles(kind, x, y, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        kind,
        x,
        y,
        vx: (random() - 0.5) * 260,
        vy: -random() * 220 - 40,
        life: 0.5 + random() * 0.5,
        maxLife: 1,
        size: 3 + random() * 5,
        spin: random() * Math.PI * 2,
      });
    }
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1 });
  }

  function turkeyBox() {
    const t = state.turkey;
    const height = t.sliding ? PLAYER.slideHeight : PLAYER.height;
    return { x: TURKEY_X, y: FIELD.groundY - t.y - height, w: PLAYER.width, h: height };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function hitObstacle(obstacle) {
    const t = state.turkey;
    obstacle.done = true;
    if (t.shield) {
      t.shield = false;
      addParticles('feather', TURKEY_X + 40, FIELD.groundY - 60, 14);
      addFloat(TURKEY_X + 20, FIELD.groundY - 120, 'SHIELD!', '#ffe27a');
      state.farmerGap = Math.max(40, state.farmerGap - 20);
      return EVENT_HIT;
    }
    state.lives -= 1;
    t.invuln = PLAYER.invulnerable;
    state.farmerGap -= FARMER.hitCost;
    state.sinceHit = 0;
    state.shake = 14;
    state.flash = 1;
    addParticles('feather', TURKEY_X + 40, FIELD.groundY - 60, 16);
    addFloat(TURKEY_X + 20, FIELD.groundY - 130, 'STUMBLE!', '#ff5346');
    if (state.lives <= 0 || state.farmerGap <= 0) {
      state.over = 'caught';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function step(dt, input, demo) {
    if (state.over) return 0;
    let events = 0;
    const t = state.turkey;
    state.time += dt;
    state.sinceHit += dt;

    // Speed and stage grow with distance.
    state.speed = Math.min(SPEED.max, SPEED.start + state.distance * SPEED.perMetre);
    const stageIndex = stageFor(state.distance);
    if (stageIndex !== state.stageIndex) {
      state.stageIndex = stageIndex;
      state.banner = { text: STAGES[stageIndex].name, t: 2.2 };
      state.score += 100;
      addFloat(TURKEY_X + 60, FIELD.groundY - 180, '+100', '#7ed957');
      events |= EVENT_STAGE;
    }

    // The turkey: jump, slide, gravity.
    if (input.jump && t.y === 0 && !t.sliding) {
      t.vy = PLAYER.jumpVelocity;
    }
    if (input.slide && t.y === 0) {
      if (!t.sliding) {
        t.sliding = true;
        t.slideT = PLAYER.slideSeconds;
      }
    }
    if (t.sliding) {
      t.slideT -= dt;
      if (t.slideT <= 0 || t.y > 0) t.sliding = false;
    }
    if (t.y > 0 || t.vy > 0) {
      t.vy -= PLAYER.gravity * dt;
      t.y += t.vy * dt;
      if (t.y <= 0) {
        t.y = 0;
        t.vy = 0;
      }
    }
    t.runPhase += dt * (state.speed / 40);
    if (t.invuln > 0) t.invuln -= dt;

    // The run itself: distance, score, the farmer closing in or falling back.
    const moved = state.speed * dt;
    state.distancePx += moved;
    state.distance = state.distancePx / PX_PER_METRE;
    // Score is distance plus bonuses (corn, gold, stage clears).
    state.score = state.bonus + Math.floor(state.distance);
    if (state.sinceHit > 2) {
      state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.recoverPerSecond * dt);
    }
    if (state.farmerGap <= 0) {
      state.over = 'caught';
      return events | EVENT_OVER;
    }
    if (state.distance >= ESCAPE_DISTANCE) {
      state.over = 'escaped';
      return events | EVENT_OVER | EVENT_ESCAPED;
    }

    // Spawning.
    state.spawnT -= dt;
    if (state.spawnT <= 0) {
      spawn();
      const interval = Math.max(
        SPAWN.minInterval,
        SPAWN.interval - state.distance * SPAWN.shrinkPerMetre,
      );
      state.spawnT = interval * (0.85 + random() * 0.3);
    }
    state.featherT -= dt;
    if (state.featherT <= 0 && !t.shield) {
      state.pickups.push({ kind: PICK_FEATHER, x: SPAWN_X, y: 60, taken: false, bob: 0 });
      state.featherT = 22 + random() * 8;
    }

    // Move the world left past the turkey.
    const box = turkeyBox();
    for (const ob of state.obstacles) {
      ob.x -= moved;
      if (ob.kind === KIND_KNIFE) {
        ob.bladeX = ob.x + 75 + Math.sin(state.time * 2.4 + ob.phase) * 70;
      }
      if (ob.kind === KIND_OVEN) {
        ob.emberT -= dt;
        if (ob.emberT <= 0) {
          ob.emberT = 0.12;
          state.particles.push({
            kind: 'ember',
            x: ob.x + 20 + random() * 110,
            y: FIELD.groundY - ob.h - 6,
            vx: (random() - 0.5) * 30,
            vy: -60 - random() * 60,
            life: 0.7,
            maxLife: 0.7,
            size: 2 + random() * 3,
            spin: 0,
          });
        }
      }
      if (ob.kind === KIND_POT) {
        ob.steamT -= dt;
      }
    }
    for (const p of state.pickups) {
      p.x -= moved;
      p.bob += dt * 3;
    }
    state.obstacles = state.obstacles.filter((ob) => ob.x + ob.w > -80);
    state.pickups = state.pickups.filter((p) => p.x > -60 && !p.taken);

    if (!demo) {
      // Collisions with obstacles.
      for (const ob of state.obstacles) {
        if (ob.done || ob.x > TURKEY_X + PLAYER.width + 10 || ob.x + ob.w < TURKEY_X - 10) continue;
        let hit = false;
        if (ob.kind === KIND_KNIFE) {
          const blade = { x: ob.bladeX - KNIFE_WIDTH / 2, y: KNIFE_Y, w: KNIFE_WIDTH, h: KNIFE_HEIGHT };
          hit = overlaps(box, blade);
        } else {
          hit = overlaps(box, { x: ob.x, y: FIELD.groundY - ob.h, w: ob.w, h: ob.h });
        }
        if (hit && t.invuln <= 0) {
          events |= hitObstacle(ob);
          if (state.over) return events;
        }
      }
      // Pickups.
      for (const p of state.pickups) {
        if (p.taken) continue;
        const px = p.x;
        const py = FIELD.groundY - p.y - CORN.size;
        if (Math.abs(px + 13 - (box.x + box.w / 2)) < 48 && py + CORN.size > box.y && py < box.y + box.h) {
          p.taken = true;
          if (p.kind === PICK_CORN) {
            state.bonus += CORN.points;
            state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.cornBonus);
            addFloat(px, py - 10, '+10', '#f2c94c');
            addParticles('spark', px + 13, py + 13, 6);
            events |= 16; // EVENT_CORN
          } else if (p.kind === PICK_GOLD) {
            state.bonus += CORN.goldPoints;
            addFloat(px, py - 10, '+50', '#ffe27a');
            addParticles('spark', px + 13, py + 13, 10);
            events |= 32; // EVENT_GOLD
          } else {
            t.shield = true;
            addFloat(px, py - 10, 'SHIELD!', '#ffe27a');
            events |= 64; // EVENT_FEATHER
          }
        }
      }
    }

    // Ambient leaves and dust.
    state.leafT -= dt;
    if (state.leafT <= 0) {
      state.leafT = 0.14;
      state.particles.push({
        kind: 'leaf',
        x: FIELD.width + 20,
        y: 40 + random() * 260,
        vx: -state.speed * 0.35 - 20,
        vy: 24 + random() * 30,
        life: 4,
        maxLife: 4,
        size: 5 + random() * 6,
        spin: random() * Math.PI * 2,
      });
    }
    if (t.y === 0) {
      state.dustT -= dt;
      if (state.dustT <= 0) {
        state.dustT = 0.09;
        state.particles.push({
          kind: 'dust',
          x: TURKEY_X + 10,
          y: FIELD.groundY - 4,
          vx: -60 - random() * 40,
          vy: -14 - random() * 20,
          life: 0.45,
          maxLife: 0.45,
          size: 4 + random() * 4,
          spin: 0,
        });
      }
    }

    // Particles, floats, banner, shake and flash decay.
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.kind === 'leaf' ? 12 * dt : 0;
      pt.spin += dt * 2;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < FIELD.height + 20);
    for (const f of state.floats) {
      f.y -= 42 * dt;
      f.life -= dt * 0.9;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);

    return events;
  }

  function reset() {
    random = createRandom(seed);
    const fresh = freshState();
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
  }

  return { state, step, reset };
}

// Extra event bits for pickups, read by main.js for sound.
export const EVENT_CORN = 16;
export const EVENT_GOLD = 32;
export const EVENT_FEATHER = 64;
