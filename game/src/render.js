// Fowl Play — the renderer: paints the world, the HUD and the screens onto one
// canvas. The playfield is a fixed 1280x720 logical area scaled to the window;
// nothing here knows about the screen size. All art is drawn with canvas paths,
// so the game ships no image files.

import { CORN, ESCAPE_DISTANCE, FIELD, FONT, PALETTE, STAGES, TURKEY_X } from './config.js';
import { KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_OVEN, KIND_POT, PICK_FEATHER, PICK_GOLD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800, stroke = null) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = Math.max(2, size / 12);
    ctx.strokeStyle = stroke;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -4, -6, -12, 0, -6);
  ctx.bezierCurveTo(6, -12, 11, -4, 0, 6);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff5346';
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth * dpr;
    const h = canvas.clientHeight * dpr;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function drawTurkey(x, feetY, opts) {
    const { runPhase = 0, sliding = false, jumping = false, invuln = 0, shield = false, scale = 1 } = opts;
    ctx.save();
    ctx.translate(x, feetY);
    // While invulnerable the turkey pulses faintly, never vanishes: a blink
    // that hides it reads as a glitch to anyone playing.
    if (invuln > 0) ctx.globalAlpha = 0.55 + 0.35 * Math.abs(Math.sin(invuln * 10));
    ctx.scale(scale * 1.15, scale * 1.15);
    if (sliding) ctx.scale(1.25, 0.72);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 44, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#e8a33c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-8 + Math.sin(runPhase) * 14, 0);
    ctx.moveTo(8, -14);
    ctx.lineTo(8 - Math.sin(runPhase) * 14, 0);
    ctx.stroke();
    // Tail fan: five feathers fanned behind.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42;
      const fx = Math.cos(angle) * 34 - 18;
      const fy = Math.sin(angle) * 34 - 22;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = PALETTE.tail[i];
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(0, -8, 3.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = PALETTE.turkey;
    ctx.beginPath();
    ctx.ellipse(0, -30, 40, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyBelly;
    ctx.beginPath();
    ctx.ellipse(8, -22, 24, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing, flapping with the run.
    ctx.save();
    ctx.translate(-6, -32);
    ctx.rotate(jumping ? -0.9 : -0.25 + Math.sin(runPhase * 2) * 0.25);
    ctx.fillStyle = '#6e3f22';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Head, beak and wattle.
    ctx.fillStyle = PALETTE.head;
    ctx.beginPath();
    ctx.arc(34, -58, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(46, -60);
    ctx.lineTo(62, -55);
    ctx.lineTo(46, -51);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(40, -44, 5, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(38, -62, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(39, -62, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (shield) {
      ctx.strokeStyle = 'rgba(255, 226, 122, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -32, 62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFarmer(x, feetY, runPhase, reaching) {
    ctx.save();
    ctx.translate(x, feetY);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const swing = Math.sin(runPhase) * 0.6;
    // Legs: overalls.
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -34);
    ctx.lineTo(-6 + Math.sin(runPhase) * 12, 0);
    ctx.moveTo(6, -34);
    ctx.lineTo(6 - Math.sin(runPhase) * 12, 0);
    ctx.stroke();
    // Body: shirt and overalls bib.
    ctx.fillStyle = PALETTE.farmerShirt;
    rr(ctx, -20, -72, 40, 42, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerOveralls;
    rr(ctx, -16, -58, 32, 28, 6);
    ctx.fill();
    // Arms pumping; reaching when close.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (reaching) {
      ctx.moveTo(14, -62);
      ctx.lineTo(40, -58);
    } else {
      ctx.moveTo(-16, -64);
      ctx.lineTo(-30, -44 + swing * 10);
      ctx.moveTo(16, -64);
      ctx.lineTo(30, -44 - swing * 10);
    }
    ctx.stroke();
    // Head and straw hat.
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(4, -86, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(4, -96, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    rr(ctx, -8, -110, 24, 15, 5);
    ctx.fill();
    // Angry eyes and moustache.
    ctx.strokeStyle = '#3a2415';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -92);
    ctx.lineTo(18, -89);
    ctx.stroke();
    ctx.fillStyle = '#3a2415';
    ctx.beginPath();
    ctx.ellipse(12, -80, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSky(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.75, PALETTE.skyLow);
    g.addColorStop(1, PALETTE.horizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low sun with a glow.
    const sunX = 980;
    const sunY = 430;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 180);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 180, sunY - 180, 360, 360);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
    ctx.fill();
    // Early stars up top.
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 26; i += 1) {
      const sx = (i * 397) % FIELD.width;
      const sy = (i * 173) % 150;
      ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 20;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 205, 160, 0.28)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 - state.distancePx * 0.12) % (FIELD.width + 320) + FIELD.width + 320) % (FIELD.width + 320) - 160;
      const cy = 90 + i * 42;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 50, cy + 6, 60, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScenery(state) {
    const far = (state.distancePx * 0.25) % 320;
    const mid = (state.distancePx * 0.55) % 240;
    // Far: barns and silos alternate with tree clusters, so the skyline varies.
    ctx.fillStyle = PALETTE.far;
    for (let i = -1; i < 6; i += 1) {
      const bx = i * 320 - far;
      if (i % 2 === 0) {
        ctx.fillRect(bx + 40, 470, 120, 150);
        ctx.beginPath();
        ctx.moveTo(bx + 30, 470);
        ctx.lineTo(bx + 100, 420);
        ctx.lineTo(bx + 170, 470);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(bx + 210, 440, 40, 180);
        ctx.beginPath();
        ctx.arc(bx + 230, 440, 20, Math.PI, 0);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(bx + 90, 520, 46, 0, Math.PI * 2);
        ctx.arc(bx + 150, 500, 58, 0, Math.PI * 2);
        ctx.arc(bx + 215, 524, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(bx + 86, 520, 8, 100);
        ctx.fillRect(bx + 146, 520, 8, 100);
        ctx.fillRect(bx + 211, 520, 8, 100);
        ctx.beginPath();
        ctx.arc(bx + 280, 540, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(bx + 277, 540, 6, 80);
      }
    }
    // Mid: fence posts and bushes.
    ctx.fillStyle = PALETTE.mid;
    for (let i = -1; i < 7; i += 1) {
      const fx = i * 240 - mid;
      ctx.fillRect(fx, 560, 10, 60);
      ctx.fillRect(fx + 120, 566, 10, 54);
      ctx.fillRect(fx, 572, 130, 7);
      ctx.fillRect(fx, 592, 130, 7);
      ctx.beginPath();
      ctx.arc(fx + 190, 600, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
    // Grass tufts and stones scrolling with the run.
    const near = state.distancePx % 90;
    ctx.strokeStyle = PALETTE.grass;
    ctx.lineWidth = 3;
    for (let i = -1; i < 16; i += 1) {
      const gx = i * 90 - near;
      ctx.beginPath();
      ctx.moveTo(gx, FIELD.groundY + 26);
      ctx.lineTo(gx - 5, FIELD.groundY + 12);
      ctx.moveTo(gx + 6, FIELD.groundY + 26);
      ctx.lineTo(gx + 10, FIELD.groundY + 14);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(gx + 40, FIELD.groundY + 62, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawObstacles(state) {
    for (const ob of state.obstacles) {
      const top = FIELD.groundY - ob.h;
      if (ob.kind === KIND_FENCE) {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(ob.x, top, 12, ob.h);
        ctx.fillRect(ob.x + ob.w - 12, top, 12, ob.h);
        ctx.fillRect(ob.x, top + 8, ob.w, 9);
        ctx.fillRect(ob.x, top + 30, ob.w, 9);
        ctx.fillStyle = '#9c6b3f';
        ctx.fillRect(ob.x, top + 8, ob.w, 3);
      } else if (ob.kind === KIND_HAY) {
        ctx.fillStyle = '#d9a441';
        rr(ctx, ob.x, top, ob.w, ob.h, 18);
        ctx.fill();
        ctx.strokeStyle = '#a67c2e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ob.x + 14, top + 6);
        ctx.lineTo(ob.x + 14, top + ob.h - 6);
        ctx.moveTo(ob.x + ob.w - 14, top + 6);
        ctx.lineTo(ob.x + ob.w - 14, top + ob.h - 6);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(166,124,46,0.7)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i += 1) {
          ctx.beginPath();
          ctx.moveTo(ob.x + 24 + i * 16, top + 12);
          ctx.lineTo(ob.x + 20 + i * 16, top + ob.h - 12);
          ctx.stroke();
        }
      } else if (ob.kind === KIND_OVEN) {
        // Black iron oven, door glowing with fire.
        ctx.fillStyle = PALETTE.oven;
        rr(ctx, ob.x, top, ob.w, ob.h, 10);
        ctx.fill();
        ctx.fillStyle = '#17171d';
        ctx.fillRect(ob.x + ob.w / 2 - 8, top - 26, 16, 26);
        const flicker = 0.75 + Math.sin(state.time * 9 + ob.x) * 0.25;
        ctx.fillStyle = PALETTE.ovenGlow;
        ctx.globalAlpha = flicker;
        rr(ctx, ob.x + 28, top + 44, ob.w - 56, 58, 8);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.moveTo(ob.x + ob.w / 2 - 16, top + 92);
        ctx.quadraticCurveTo(ob.x + ob.w / 2 - 26, top + 62, ob.x + ob.w / 2, top + 52);
        ctx.quadraticCurveTo(ob.x + ob.w / 2 + 26, top + 62, ob.x + ob.w / 2 + 16, top + 92);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3a3a44';
        ctx.lineWidth = 4;
        ctx.strokeRect(ob.x + 28, top + 44, ob.w - 56, 58);
        ctx.fillStyle = '#c9c9d4';
        ctx.fillRect(ob.x + ob.w / 2 - 20, top + 16, 40, 6);
      } else if (ob.kind === KIND_POT) {
        ctx.fillStyle = '#1e1e26';
        rr(ctx, ob.x, top + 10, ob.w, ob.h - 10, 12);
        ctx.fill();
        ctx.fillStyle = '#2e2e38';
        ctx.fillRect(ob.x - 6, top + 4, ob.w + 12, 12);
        // Steam.
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i += 1) {
          const sx = ob.x + 24 + i * 24;
          const sway = Math.sin(state.time * 2 + ob.steamT + i * 2) * 8;
          ctx.beginPath();
          ctx.moveTo(sx, top);
          ctx.quadraticCurveTo(sx + sway, top - 22, sx - sway * 0.5, top - 42);
          ctx.stroke();
        }
        ctx.fillStyle = '#7ed957';
        ctx.beginPath();
        ctx.arc(ob.x + ob.w / 2 - 12, top + 2, 7, 0, Math.PI * 2);
        ctx.arc(ob.x + ob.w / 2 + 14, top + 4, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.kind === KIND_KNIFE) {
        // Wooden frame: two posts and a beam; the blade swings between them.
        ctx.fillStyle = '#6b4a2f';
        ctx.fillRect(ob.x, FIELD.groundY - 120, 16, 120);
        ctx.fillRect(ob.x + ob.w - 16, FIELD.groundY - 120, 16, 120);
        ctx.fillRect(ob.x, FIELD.groundY - 128, ob.w, 14);
        const bladeX = ob.bladeX;
        ctx.strokeStyle = '#9a9a9a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bladeX, FIELD.groundY - 114);
        ctx.lineTo(bladeX, 528);
        ctx.stroke();
        const swing = Math.sin(state.time * 2.4 + ob.phase) * 0.35;
        ctx.save();
        ctx.translate(bladeX, 550);
        ctx.rotate(swing);
        ctx.fillStyle = PALETTE.knife;
        ctx.beginPath();
        ctx.moveTo(-45, -22);
        ctx.lineTo(45, -22);
        ctx.lineTo(38, 12);
        ctx.quadraticCurveTo(0, 26, -38, 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(-34, -18, 68, 4);
        ctx.fillStyle = PALETTE.knifeHandle;
        ctx.fillRect(-12, -30, 24, 12);
        ctx.restore();
      }
    }
  }

  function drawPickups(state) {
    for (const p of state.pickups) {
      if (p.taken) continue;
      const bobY = Math.sin(p.bob) * 5;
      const x = p.x + 13;
      const y = FIELD.groundY - p.y - CORN.size + bobY;
      if (p.kind === PICK_FEATHER) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(p.bob * 0.5) * 0.4);
        ctx.fillStyle = PALETTE.feather;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c9b98a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(0, 22);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const gold = p.kind === PICK_GOLD;
      if (gold) {
        ctx.save();
        ctx.shadowColor = '#ffe27a';
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = gold ? PALETTE.goldCorn : PALETTE.corn;
      ctx.beginPath();
      ctx.ellipse(x, y, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      if (gold) ctx.restore();
      ctx.fillStyle = 'rgba(120, 80, 0, 0.5)';
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          ctx.beginPath();
          ctx.arc(x - 5 + c * 10, y - 8 + r * 8, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#4e7a2e';
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 8);
      ctx.lineTo(x - 20, y + 22);
      ctx.lineTo(x - 4, y + 14);
      ctx.closePath();
      ctx.moveTo(x + 12, y + 8);
      ctx.lineTo(x + 20, y + 22);
      ctx.lineTo(x + 4, y + 14);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'leaf') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.spin);
        ctx.globalAlpha = a;
        ctx.fillStyle = ['#d2691e', '#e8a33c', '#c0392b'][Math.floor(pt.spin * 3) % 3] || '#d2691e';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pt.kind === 'dust') {
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = '#c9a67a';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'ember') {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ff9a3c';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'feather') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.spin);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#f5efe0';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      text(ctx, f.text, f.x, f.y, 24, f.color, 'center', 800, 'rgba(0,0,0,0.6)');
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD(state, best) {
    // Top panel.
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 16, 14, 1248, 66, 12);
    ctx.fill();
    text(ctx, `SCORE ${state.score}`, 40, 48, 30, PALETTE.text, 'left', 800);
    text(ctx, `BEST ${Math.max(best, state.score)}`, 40, 70, 15, PALETTE.muted, 'left', 600);
    // Distance bar: turkey and farmer markers racing to the forest gate.
    const barX = 330;
    const barY = 38;
    const barW = 620;
    const frac = Math.min(1, state.distance / ESCAPE_DISTANCE);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, barX, barY, barW, 16, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.good;
    rr(ctx, barX, barY, barW * frac, 16, 8);
    ctx.fill();
    text(ctx, `${Math.floor(state.distance)} m / ${ESCAPE_DISTANCE} m`, barX + barW / 2, barY - 14, 15, PALETTE.text, 'center', 700);
    // Farmer marker trails the turkey marker on the same bar.
    const farmerFrac = Math.max(0, frac - state.farmerGap / 900);
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(barX + barW * farmerFrac, barY + 8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(barX + barW * frac, barY + 8, 9, 0, Math.PI * 2);
    ctx.fill();
    // Forest gate at the end of the bar: a little pine.
    ctx.fillStyle = '#2e7a3e';
    ctx.beginPath();
    ctx.moveTo(barX + barW + 22, barY - 6);
    ctx.lineTo(barX + barW + 12, barY + 12);
    ctx.lineTo(barX + barW + 32, barY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(barX + barW + 19, barY + 12, 6, 6);
    // Lives.
    for (let i = 0; i < 3; i += 1) {
      heart(ctx, 1010 + i * 34, 40, 26, i < state.lives);
    }
    text(ctx, STAGES[state.stageIndex].name, 1010, 68, 15, PALETTE.muted, 'left', 700);
    // Farmer closing in: warn loudly.
    if (state.farmerGap < 80 && !state.over) {
      const pulse = 0.6 + Math.sin(state.time * 8) * 0.4;
      ctx.globalAlpha = pulse;
      text(ctx, 'THE FARMER IS CLOSE!', FIELD.width / 2, 108, 24, PALETTE.danger, 'center', 800, 'rgba(0,0,0,0.6)');
      ctx.globalAlpha = 1;
    }
    // Early control hints.
    if (state.time < 6 && !state.over) {
      text(ctx, 'SPACE / CLICK — jump      ↓ — slide under the knife      P — pause', FIELD.width / 2, FIELD.height - 24, 17, 'rgba(255,243,221,0.85)', 'center', 600, 'rgba(0,0,0,0.5)');
    }
    // Stage banner.
    if (state.banner) {
      ctx.globalAlpha = Math.min(1, state.banner.t);
      text(ctx, state.banner.text, FIELD.width / 2, 220, 54, '#ffd97a', 'center', 900, 'rgba(0,0,0,0.7)');
      ctx.globalAlpha = 1;
    }
  }

  function overlay(alpha) {
    ctx.fillStyle = `rgba(20, 10, 26, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best) {
    overlay(0.45);
    text(ctx, 'FOWL PLAY', FIELD.width / 2, 150, 96, '#ffd97a', 'center', 900, 'rgba(40,10,0,0.9)');
    text(ctx, 'T O M ’ S  T H A N K S G I V I N G  E S C A P E', FIELD.width / 2, 212, 26, PALETTE.text, 'center', 700);
    drawTurkey(FIELD.width / 2 - 180, 470, { runPhase: state.time * 6, scale: 1.9 });
    text(ctx, 'Tom is on the run. The oven is hot.', FIELD.width / 2 + 120, 420, 24, PALETTE.text, 'center', 600);
    text(ctx, 'Run 1000 m to the forest — and live.', FIELD.width / 2 + 120, 452, 24, PALETTE.text, 'center', 600);
    text(ctx, 'PRESS SPACE OR CLICK TO RUN', FIELD.width / 2, 540, 30, '#7ed957', 'center', 800, 'rgba(0,0,0,0.6)');
    text(ctx, 'SPACE / ↑ / CLICK — jump      ↓ / S — slide under the knife      P — pause      M — sound', FIELD.width / 2, 592, 18, PALETTE.muted, 'center', 600);
    if (best > 0) text(ctx, `Best score ${best}`, FIELD.width / 2, 632, 20, '#ffd97a', 'center', 700);
    text(ctx, 'An original game — no turkeys were harmed.', FIELD.width / 2, 682, 15, 'rgba(232,201,160,0.7)', 'center', 400);
  }

  function drawOver(state, best) {
    const escaped = state.over === 'escaped';
    overlay(escaped ? 0.5 : 0.62);
    if (escaped) {
      text(ctx, 'ESCAPED!', FIELD.width / 2, 210, 96, '#7ed957', 'center', 900, 'rgba(0,40,0,0.9)');
      text(ctx, 'You made it to the forest — free for another year!', FIELD.width / 2, 290, 26, PALETTE.text, 'center', 600);
    } else {
      text(ctx, 'CAUGHT!', FIELD.width / 2, 210, 96, '#ff5346', 'center', 900, 'rgba(40,0,0,0.9)');
      text(ctx, `The farmer got you at ${Math.floor(state.distance)} m.`, FIELD.width / 2, 290, 26, PALETTE.text, 'center', 600);
    }
    text(ctx, `Score ${state.score}      Distance ${Math.floor(state.distance)} m      Best ${Math.max(best, state.score)}`, FIELD.width / 2, 360, 26, '#ffd97a', 'center', 700);
    text(ctx, 'PRESS SPACE OR CLICK TO RUN AGAIN', FIELD.width / 2, 440, 28, '#7ed957', 'center', 800, 'rgba(0,0,0,0.6)');
  }

  function draw(screen, state, best) {
    resize();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PALETTE.skyTop;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();
    drawSky(state);
    drawScenery(state);
    drawPickups(state);
    drawObstacles(state);
    // The farmer, behind the turkey, closing in.
    const farmerX = TURKEY_X - state.farmerGap - 60;
    if (farmerX > -90) {
      drawFarmer(farmerX, FIELD.groundY, state.turkey.runPhase, state.farmerGap < 60);
    }
    const t = state.turkey;
    drawTurkey(TURKEY_X + 42, FIELD.groundY - t.y, {
      runPhase: t.runPhase,
      sliding: t.sliding,
      jumping: t.y > 0,
      invuln: t.invuln,
      shield: t.shield,
    });
    drawParticles(state);
    drawFloats(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(state, best);
    if (state.flash > 0) {
      const g = ctx.createRadialGradient(640, 360, 200, 640, 360, 720);
      g.addColorStop(0, 'rgba(255,40,30,0)');
      g.addColorStop(1, `rgba(255,40,30,${state.flash * 0.55})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) {
      overlay(0.55);
      text(ctx, 'PAUSED', FIELD.width / 2, 320, 72, PALETTE.text, 'center', 900, 'rgba(0,0,0,0.7)');
      text(ctx, 'Press P to keep running', FIELD.width / 2, 400, 24, PALETTE.muted, 'center', 600);
    } else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
    ctx.restore();
  }

  return { draw };
}
