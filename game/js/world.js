// The scrolling world: three stages (farmyard, barn, kitchen), the obstacles
// and treats in them, the forest gate at the end, and all the scenery.
// Distances are in metres; the world scrolls at the game's speed.
import { clamp, mulberry32, pick, range } from './rng.js';
import { GROUND_Y } from './turkey.js';

export const STAGES = [
  { name: 'THE FARMYARD', from: 0, to: 500, sky: ['#fde6a8', '#f6c453'], ground: '#b5772e' },
  { name: 'THE BARN', from: 500, to: 1000, sky: ['#f9cf7a', '#e8912d'], ground: '#8a5a22' },
  { name: 'THE KITCHEN', from: 1000, to: 1500, sky: ['#f7b267', '#d95f33'], ground: '#6e4520' },
];
export const ESCAPE_DISTANCE = 1500;

const OBSTACLE_DEFS = {
  fence: { w: 26, h: 52, jump: true },
  log: { w: 64, h: 26, jump: true },
  branch: { w: 44, h: 30, duck: true },
  oven: { w: 92, h: 74, jump: true },
  puddle: { w: 78, h: 14, jump: true },
};

export class World {
  constructor(seed) {
    this.rand = mulberry32(seed);
    this.obstacles = [];
    this.items = [];
    this.knives = [];
    this.spawnX = 1050;
    this.nextSpawnAt = 320;
    this.distance = 0;
    this.gateX = null;
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        x: this.rand() * 1100,
        y: 40 + this.rand() * 110,
        s: 0.6 + this.rand() * 0.9,
        v: 6 + this.rand() * 10,
      });
    }
  }

  reset(seed) {
    this.rand = mulberry32(seed);
    this.obstacles = [];
    this.items = [];
    this.knives = [];
    this.spawnX = 1050;
    this.nextSpawnAt = 320;
    this.distance = 0;
    this.gateX = null;
  }

  stageIndex() {
    if (this.distance < 500) return 0;
    if (this.distance < 1000) return 1;
    return 2;
  }

  stage() {
    return STAGES[this.stageIndex()];
  }

  update(dt, speed, speedFactor) {
    const dx = speed * dt;
    this.distance += (dx / 22) * speedFactor;
    for (const cloud of this.clouds) {
      cloud.x -= cloud.v * dt;
      if (cloud.x < -140) {
        cloud.x = 1000 + this.rand() * 120;
        cloud.y = 40 + this.rand() * 110;
      }
    }
    // Spawn ahead of the turkey.
    this.nextSpawnAt -= dx;
    if (this.nextSpawnAt <= 0 && this.distance < ESCAPE_DISTANCE - 60) {
      this.spawnRow();
      const stage = this.stageIndex();
      const base = 300 - stage * 36;
      this.nextSpawnAt = base + this.rand() * 190;
    }
    if (this.distance >= ESCAPE_DISTANCE - 60 && this.gateX === null) {
      this.gateX = 1040;
    }
    if (this.gateX !== null) this.gateX -= dx;
    for (const o of this.obstacles) o.x -= dx;
    for (const it of this.items) it.x -= dx;
    for (const k of this.knives) {
      k.x -= dx + k.vx * dt;
      k.y += k.vy * dt;
      k.vy += 900 * dt;
      k.rot += 7 * dt;
    }
    this.obstacles = this.obstacles.filter((o) => o.x > -160);
    this.items = this.items.filter((it) => it.x > -60);
    this.knives = this.knives.filter((k) => k.x > -60 && k.y < 560);
  }

  spawnRow() {
    const stage = this.stageIndex();
    const pool =
      stage === 0
        ? ['fence', 'fence', 'log', 'puddle', 'fence']
        : stage === 1
          ? ['fence', 'branch', 'log', 'branch', 'fence']
          : ['oven', 'branch', 'oven', 'log', 'fence'];
    const kind = pick(this.rand, pool);
    const def = OBSTACLE_DEFS[kind];
    const x = 1000 + this.rand() * 60;
    this.obstacles.push({
      kind,
      x,
      y: GROUND_Y,
      w: def.w,
      h: def.h,
      hit: false,
      jump: !!def.jump,
      duck: !!def.duck,
    });
    // A treat floats above most obstacles, and sometimes on the ground line.
    if (this.rand() < 0.72) {
      const treat = this.rand() < 0.18 ? 'feather' : this.rand() < 0.4 ? 'pumpkin' : 'corn';
      this.items.push({
        kind: treat,
        x: x + def.w / 2,
        y: GROUND_Y - def.h - (treat === 'corn' ? 52 : 30) - this.rand() * 26,
        taken: false,
        bob: this.rand() * 6,
      });
    } else if (this.rand() < 0.4) {
      this.items.push({
        kind: 'corn',
        x: x + 130 + this.rand() * 60,
        y: GROUND_Y - 66,
        taken: false,
        bob: this.rand() * 6,
      });
    }
  }

  throwKnife(fromX, fromY) {
    this.knives.push({
      x: fromX,
      y: fromY,
      vx: 130,
      vy: -260,
      rot: 0,
      w: 34,
      h: 10,
    });
  }

  // Returns 'hit' | 'corn' | 'feather' | 'pumpkin' | null for the first event.
  collide(turkeyBox) {
    for (const o of this.obstacles) {
      if (o.hit) continue;
      const box = { x: o.x, y: o.y - o.h, w: o.w, h: o.h };
      if (this.overlap(turkeyBox, box)) {
        o.hit = true;
        return { type: 'hit', obstacle: o };
      }
    }
    for (const it of this.items) {
      if (it.taken) continue;
      const box = { x: it.x - 16, y: it.y - 16, w: 32, h: 32 };
      if (this.overlap(turkeyBox, box)) {
        it.taken = true;
        return { type: it.kind };
      }
    }
    for (const k of this.knives) {
      const box = { x: k.x - 16, y: k.y - 5, w: 32, h: 10 };
      if (this.overlap(turkeyBox, box)) {
        k.y = 9999;
        return { type: 'hit', obstacle: k };
      }
    }
    return null;
  }

  overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  drawBackground(ctx, time) {
    const stage = this.stage();
    const grad = ctx.createLinearGradient(0, 0, 0, 540);
    grad.addColorStop(0, stage.sky[0]);
    grad.addColorStop(1, stage.sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 540);

    // Low autumn sun.
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(820, 84, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
    ctx.beginPath();
    ctx.arc(820, 84, 52, 0, Math.PI * 2);
    ctx.fill();

    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 42 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 30 * c.s, c.y + 4, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rolling hills and the stage's landmark building.
    ctx.fillStyle = '#c98a3d';
    ctx.beginPath();
    ctx.ellipse(180, 470, 320, 70, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#a96f28';
    ctx.beginPath();
    ctx.ellipse(760, 472, 360, 80, 0, Math.PI, 0);
    ctx.fill();

    const idx = this.stageIndex();
    if (idx === 0) this.drawFarmhouse(ctx, 700, 392);
    if (idx === 1) this.drawBarn(ctx, 700, 372);
    if (idx === 2) this.drawKitchenWindow(ctx, 690, 330);

    // Ground with a dirt track.
    ctx.fillStyle = stage.ground;
    ctx.fillRect(0, GROUND_Y, 960, 88);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, GROUND_Y, 960, 6);
    ctx.fillStyle = '#d9a05b';
    ctx.fillRect(0, GROUND_Y + 34, 960, 10);
    // Tufts of grass.
    ctx.strokeStyle = '#7d8c2f';
    ctx.lineWidth = 3;
    for (let gx = 20; gx < 960; gx += 74) {
      const sway = Math.sin(time * 1.4 + gx) * 3;
      ctx.beginPath();
      ctx.moveTo(gx, GROUND_Y + 6);
      ctx.lineTo(gx + sway, GROUND_Y - 8);
      ctx.moveTo(gx + 8, GROUND_Y + 6);
      ctx.lineTo(gx + 8 - sway, GROUND_Y - 6);
      ctx.stroke();
    }
  }

  drawFarmhouse(ctx, x, y) {
    ctx.fillStyle = '#f5f0e1';
    ctx.fillRect(x, y, 170, 60);
    ctx.fillStyle = '#a93226';
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 85, y - 44);
    ctx.lineTo(x + 182, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(x + 74, y + 22, 24, 38);
    ctx.fillStyle = '#f6c453';
    ctx.fillRect(x + 18, y + 12, 26, 26);
    ctx.fillRect(x + 126, y + 12, 26, 26);
    ctx.fillStyle = '#7b4a2b';
    ctx.fillRect(x + 150, y - 52, 14, 34);
  }

  drawBarn(ctx, x, y) {
    ctx.fillStyle = '#922b21';
    ctx.fillRect(x, y, 180, 80);
    ctx.fillStyle = '#7b241c';
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x + 90, y - 52);
    ctx.lineTo(x + 186, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f5f0e1';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 66, y + 80);
    ctx.lineTo(x + 114, y);
    ctx.moveTo(x + 114, y + 80);
    ctx.lineTo(x + 66, y);
    ctx.stroke();
    ctx.strokeStyle = '#f5f0e1';
    ctx.strokeRect(x + 66, y, 48, 80);
    ctx.fillStyle = '#f6c453';
    ctx.beginPath();
    ctx.arc(x + 90, y - 30, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  drawKitchenWindow(ctx, x, y) {
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(x, y, 190, 122);
    ctx.fillStyle = '#2e4053';
    ctx.fillRect(x + 12, y + 12, 166, 98);
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.arc(x + 60, y + 55, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf2f8';
    ctx.fillRect(x + 120, y + 30, 34, 60);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(x + 30, y + 82, 120, 8);
  }

  drawObstacles(ctx, time) {
    for (const o of this.obstacles) {
      if (o.hit) continue;
      ctx.save();
      if (o.kind === 'fence') {
        ctx.fillStyle = '#8d5a2b';
        ctx.fillRect(o.x, o.y - 52, 6, 52);
        ctx.fillRect(o.x + 20, o.y - 52, 6, 52);
        ctx.fillRect(o.x - 4, o.y - 44, 34, 7);
        ctx.fillRect(o.x - 4, o.y - 24, 34, 7);
        ctx.fillStyle = '#a9713a';
        ctx.fillRect(o.x - 4, o.y - 44, 34, 3);
      } else if (o.kind === 'log') {
        ctx.fillStyle = '#6e4a1f';
        ctx.beginPath();
        ctx.ellipse(o.x + 32, o.y - 13, 32, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a9713a';
        ctx.beginPath();
        ctx.ellipse(o.x + 32, o.y - 13, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5d3a1f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x + 32, o.y - 13, 12, 0, Math.PI * 2);
        ctx.stroke();
      } else if (o.kind === 'branch') {
        ctx.strokeStyle = '#5d3a1f';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(o.x - 8, o.y - 96);
        ctx.lineTo(o.x + 22, o.y - 62);
        ctx.lineTo(o.x + 52, o.y - 96);
        ctx.stroke();
        ctx.fillStyle = '#c0392b';
        for (const [lx, ly] of [[-2, -92], [22, -66], [48, -92]]) {
          ctx.beginPath();
          ctx.arc(o.x + lx, o.y + ly, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e67e22';
        ctx.beginPath();
        ctx.arc(o.x + 12, o.y - 80, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.kind === 'oven') {
        const flicker = 0.75 + Math.sin(time * 9 + o.x) * 0.25;
        ctx.fillStyle = `rgba(255, 120, 30, ${0.25 * flicker})`;
        ctx.beginPath();
        ctx.ellipse(o.x + 46, o.y - 10, 70, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2e2e2e';
        ctx.fillRect(o.x, o.y - 74, 92, 74);
        ctx.fillStyle = '#4a4a4a';
        ctx.fillRect(o.x + 6, o.y - 68, 80, 10);
        ctx.fillStyle = `rgba(255, ${Math.floor(140 + 80 * flicker)}, 40, ${0.65 + 0.35 * flicker})`;
        ctx.fillRect(o.x + 14, o.y - 52, 64, 40);
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 3;
        ctx.strokeRect(o.x + 14, o.y - 52, 64, 40);
        ctx.fillStyle = '#d5dbdb';
        ctx.beginPath();
        ctx.arc(o.x + 78, o.y - 64, 4, 0, Math.PI * 2);
        ctx.arc(o.x + 66, o.y - 64, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e74c3c';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HOT!', o.x + 46, o.y - 84);
      } else if (o.kind === 'puddle') {
        ctx.fillStyle = '#5dade2';
        ctx.beginPath();
        ctx.ellipse(o.x + 39, o.y - 7, 39, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(o.x + 24, o.y - 9, 14, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const k of this.knives) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.rot);
      ctx.fillStyle = '#d5dbdb';
      ctx.fillRect(-16, -3, 26, 6);
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(-24, -3, 9, 6);
      ctx.restore();
    }
    for (const it of this.items) {
      if (it.taken) continue;
      const bobY = it.y + Math.sin(time * 3 + it.bob) * 4;
      if (it.kind === 'corn') {
        ctx.save();
        ctx.translate(it.x, bobY);
        ctx.rotate(-0.4);
        ctx.fillStyle = '#f1c40f';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7cb342';
        ctx.beginPath();
        ctx.moveTo(-8, -12);
        ctx.lineTo(-16, -26);
        ctx.lineTo(-2, -16);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(8, -12);
        ctx.lineTo(16, -26);
        ctx.lineTo(2, -16);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (it.kind === 'feather') {
        ctx.save();
        ctx.translate(it.x, bobY);
        ctx.rotate(0.5);
        ctx.fillStyle = '#e67e22';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f9e79f';
        ctx.beginPath();
        ctx.ellipse(0, -12, 3, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = '#e67e22';
        ctx.beginPath();
        ctx.ellipse(it.x, bobY, 14, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#935116';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(it.x, bobY - 12);
        ctx.quadraticCurveTo(it.x + 4, bobY - 18, it.x + 8, bobY - 16);
        ctx.stroke();
      }
    }
    if (this.gateX !== null) {
      ctx.save();
      ctx.translate(this.gateX, GROUND_Y);
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(-8, -170, 12, 170);
      ctx.fillRect(56, -170, 12, 170);
      ctx.fillRect(-8, -170, 76, 14);
      ctx.fillStyle = '#f9e79f';
      ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE WOODS', 30, -178);
      ctx.fillStyle = '#1b5e20';
      ctx.beginPath();
      ctx.ellipse(30, -60, 26, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath();
      ctx.ellipse(30, -110, 20, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
